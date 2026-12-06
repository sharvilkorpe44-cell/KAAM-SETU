import { generateGeminiJson } from "./gemini-client";
import { haversineKm } from "../geo";
import { queryNearbyWorkersViaPostGis } from "../supabase/sync";
import type { MatchExplanation, PortfolioItem, WorkerProfile } from "@/types/domain";

export interface MatchQuery {
  trade?: string;
  skills?: string[];
  lat: number;
  lng: number;
  maxDistanceKm?: number;
  queryText?: string;
}

export function runIntelligentJobMatching(
  workers: WorkerProfile[],
  portfolioItems: PortfolioItem[],
  query: MatchQuery
): MatchExplanation[] {
  const maxDist = query.maxDistanceKm ?? 50;
  const searchTerms = [
    ...(query.skills || []),
    ...(query.queryText ? query.queryText.toLowerCase().split(/\s+/) : []),
  ]
    .map((s) => s.toLowerCase().trim())
    .filter((s) => s.length > 2);

  const scored: MatchExplanation[] = workers.map((worker) => {
    const distanceKm = haversineKm(query.lat, query.lng, worker.latitude, worker.longitude);
    const workerPortfolio = portfolioItems.filter(
      (p) => p.workerId === worker.id && p.status !== "flagged"
    );

    const reasons: string[] = [];

    // 1. Skill & trade relevance (up to 35 pts)
    let skillPts = 0;
    const tradeMatches =
      !query.trade ||
      query.trade === "All" ||
      worker.trade.toLowerCase() === query.trade.toLowerCase();
    if (tradeMatches && query.trade && query.trade !== "All") {
      skillPts += 20;
      reasons.push(`Exact trade match: ${worker.trade}`);
    } else if (!query.trade || query.trade === "All") {
      skillPts += 12;
    }

    const matchedSkills = worker.skills.filter((sk) =>
      searchTerms.some((term) => sk.toLowerCase().includes(term) || term.includes(sk.toLowerCase()))
    );
    if (matchedSkills.length > 0) {
      skillPts += Math.min(15, matchedSkills.length * 6);
      reasons.push(`Skills matched: ${matchedSkills.slice(0, 3).join(", ")}`);
    } else if (tradeMatches) {
      skillPts += 8;
    }

    // 2. Proximity (up to 20 pts)
    let distPts = 0;
    if (distanceKm <= 2) {
      distPts = 20;
      reasons.push(`Hyperlocal: ${distanceKm} km away (${worker.locality})`);
    } else if (distanceKm <= 8) {
      distPts = 16;
      reasons.push(`Nearby: ${distanceKm} km away (${worker.locality})`);
    } else if (distanceKm <= maxDist) {
      distPts = Math.max(4, Math.round(14 - (distanceKm / maxDist) * 10));
      reasons.push(`${distanceKm} km from job area`);
    }

    // 3. Availability (up to 10 pts)
    const availPts =
      worker.availability === "available" ? 10 : worker.availability === "busy" ? 4 : 1;
    if (worker.availability === "available") {
      reasons.push("Available for immediate hire");
    }

    // 4. Experience & verified evidence (up to 15 pts)
    const expPts = Math.min(8, Math.round(worker.experienceYears));
    const evidencePts = Math.min(7, workerPortfolio.filter((p) => p.humanConfirmed).length * 3);
    if (workerPortfolio.length > 0) {
      reasons.push(`${workerPortfolio.length} verified work photo(s) in portfolio`);
    }

    // 5. Trust Score, ratings & response rate (up to 20 pts)
    const ratingPts = worker.ratingCount > 0 ? Math.round((worker.ratingAvg / 5) * 10) : 4;
    const responsePts = Math.round((worker.responseRate / 100) * 5);
    const trustPts = Math.round((worker.trustScore / 100) * 5);
    if (worker.ratingCount > 0) {
      reasons.push(`${worker.ratingAvg.toFixed(1)}★ (${worker.ratingCount} verified reviews) • Trust ${worker.trustScore}/100`);
    }

    const matchPercentage = Math.min(
      99,
      Math.max(15, skillPts + distPts + availPts + expPts + evidencePts + ratingPts + responsePts + trustPts)
    );

    return {
      worker,
      matchPercentage,
      distanceKm,
      reasons: reasons.slice(0, 4),
      relevantPortfolio: workerPortfolio.slice(0, 2),
      source: "sql-weighted-fallback",
    };
  });

  return scored.sort((a, b) => b.matchPercentage - a.matchPercentage || a.distanceKm - b.distanceKm);
}

/**
 * Hybrid Intelligent Matcher: combines SQL/PostGIS distance + weighted scoring,
 * and enhances top match explanations via Gemini when GEMINI_API_KEY is configured.
 */
export async function runHybridJobMatching(
  workers: WorkerProfile[],
  portfolioItems: PortfolioItem[],
  query: MatchQuery
): Promise<MatchExplanation[]> {
  const postgisNearby = await queryNearbyWorkersViaPostGis(
    query.lat,
    query.lng,
    query.maxDistanceKm ?? 50,
    query.trade
  );

  const postgisMap = new Map<string, number>();
  if (postgisNearby) {
    postgisNearby.forEach((row) => postgisMap.set(row.passportCode, row.distanceKm));
  }

  const base = runIntelligentJobMatching(workers, portfolioItems, query).map((m) => {
    const pgDist = postgisMap.get(m.worker.passportCode);
    return pgDist !== undefined ? { ...m, distanceKm: pgDist } : m;
  });

  if (query.queryText && base.length > 0) {
    const topCandidates = base.slice(0, 5).map((m) => ({
      id: m.worker.id,
      name: m.worker.fullName,
      trade: m.worker.trade,
      skills: m.worker.skills,
      distanceKm: m.distanceKm,
      trustScore: m.worker.trustScore,
      baseScore: m.matchPercentage,
    }));

    const geminiRes = await generateGeminiJson<{
      rankings: { id: string; adjustedBonus: number; customReason: string }[];
    }>(
      `Customer search query: "${query.queryText}" (trade filter: ${query.trade || "Any"}).
Review these candidate workers and return JSON {"rankings": [{"id": string, "adjustedBonus": number (-5 to +5), "customReason": string (concise <=12 words)}]}:
${JSON.stringify(topCandidates)}`
    );

    if (geminiRes?.data?.rankings?.length) {
      const rankMap = new Map(geminiRes.data.rankings.map((r) => [r.id, r]));
      return base
        .map((m) => {
          const boost = rankMap.get(m.worker.id);
          if (!boost) return m;
          const pct = Math.min(99, Math.max(15, m.matchPercentage + Math.round(boost.adjustedBonus || 0)));
          const reasons = boost.customReason
            ? [boost.customReason, ...m.reasons.filter((r) => r !== boost.customReason)].slice(0, 4)
            : m.reasons;
          return {
            ...m,
            matchPercentage: pct,
            reasons,
            source: "gemini-hybrid" as const,
          };
        })
        .sort((a, b) => b.matchPercentage - a.matchPercentage || a.distanceKm - b.distanceKm);
    }
  }

  return base;
}
