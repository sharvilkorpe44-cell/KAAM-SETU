import type { FraudAlert, PortfolioItem, VerifiedReview, WorkerProfile } from "@/types/domain";

export interface FraudSignalReport {
  workerId: string;
  signals: Omit<FraudAlert, "id" | "createdAt">[];
}

export function runFraudSignalScan(
  workers: WorkerProfile[],
  portfolioItems: PortfolioItem[],
  reviews: VerifiedReview[]
): FraudAlert[] {
  const signals: FraudAlert[] = [];
  const now = new Date().toISOString();

  // 1. Duplicate image hash across different workers
  const hashOwners = new Map<string, PortfolioItem[]>();
  for (const item of portfolioItems) {
    const arr = hashOwners.get(item.imageHash) || [];
    arr.push(item);
    hashOwners.set(item.imageHash, arr);
  }
  for (const [hash, items] of hashOwners.entries()) {
    const uniqueWorkers = new Set(items.map((i) => i.workerId));
    if (uniqueWorkers.size > 1) {
      items.forEach((item) => {
        signals.push({
          id: `sig_dup_${item.id}`,
          targetType: "portfolio",
          targetId: item.id,
          workerId: item.workerId,
          severity: "high",
          alertType: "cross_account_duplicate_image",
          signalSummary: `Review Signal: Identical portfolio image hash (${hash.slice(0, 10)}...) found across ${uniqueWorkers.size} accounts. Human review required.`,
          metadata: { imageHash: hash, accountCount: uniqueWorkers.size },
          status: "open",
          createdAt: now,
        });
      });
    }
  }

  // 2. Suspicious burst or identical reviews
  const commentCounts = new Map<string, VerifiedReview[]>();
  for (const rev of reviews) {
    const norm = rev.comment.trim().toLowerCase();
    const list = commentCounts.get(norm) || [];
    list.push(rev);
    commentCounts.set(norm, list);
  }
  for (const [, list] of commentCounts.entries()) {
    if (list.length > 1) {
      signals.push({
        id: `sig_rev_${list[0].id}`,
        targetType: "review",
        targetId: list[0].id,
        workerId: list[0].workerId,
        severity: "medium",
        alertType: "repetitive_review_text",
        signalSummary:
          "Review Signal: Identical review phrasing detected across multiple entries. Escalated for manual audit; not automatic proof of fraud.",
        metadata: { count: list.length },
        status: "open",
        createdAt: now,
      });
    }
  }

  // 3. Inconsistent experience vs rating/age check
  for (const w of workers) {
    if (w.experienceYears > 35 || (w.dailyRateInr < 250 && w.experienceYears > 5)) {
      signals.push({
        id: `sig_inc_${w.id}`,
        targetType: "worker",
        targetId: w.id,
        workerId: w.id,
        severity: "low",
        alertType: "profile_metadata_anomaly",
        signalSummary:
          "Review Signal: Unusual experience or wage entry detected. Verify with worker during onboarding call.",
        metadata: { experienceYears: w.experienceYears, dailyRateInr: w.dailyRateInr },
        status: "open",
        createdAt: now,
      });
    }
  }

  return signals;
}
