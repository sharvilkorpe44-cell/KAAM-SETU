import { NextResponse } from "next/server";
import { z } from "zod";
import { runHybridJobMatching } from "@/lib/ai/job-matching";
import { getPrivacyAwareCoords, resolveLocationCoords } from "@/lib/geo";
import { checkRateLimit } from "@/lib/security";
import { setSessionCookie } from "@/lib/auth";
import { createOrUpdateWorker, getStore } from "@/lib/store";
import type { TradeType } from "@/types/domain";

const CreateWorkerSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().max(120).optional(),
  phone: z.string().min(8).max(20).optional(),
  trade: z.enum([
    "Electrician",
    "Plumber",
    "Mason",
    "Carpenter",
    "Painter",
    "Welder",
    "Tile Setter",
    "AC Technician",
    "General Construction",
  ]),
  skills: z.array(z.string()).min(1).max(12),
  experienceYears: z.number().min(0.5).max(50),
  dailyRateInr: z.number().min(300).max(5000),
  preferredWorkType: z.enum(["daily", "contract", "hourly"]).optional(),
  city: z.string().min(2).max(40),
  locality: z.string().min(2).max(50),
  availability: z.enum(["available", "busy", "offline"]).optional(),
  bio: z.string().min(5).max(400),
  languages: z.array(z.enum(["en", "hi", "mr"])).optional(),
  voiceOnboarded: z.boolean().optional(),
  onboardingSeconds: z.number().optional(),
  simulatedEkycVerified: z.boolean().optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const trade = searchParams.get("trade") || undefined;
  const city = searchParams.get("city") || undefined;
  const availability = searchParams.get("availability") || undefined;
  const preferredWorkType = searchParams.get("workType") || undefined;
  const minTrust = Number(searchParams.get("minTrust") || 0);
  const minRating = Number(searchParams.get("minRating") || 0);
  const minExp = Number(searchParams.get("minExp") || 0);
  const q = searchParams.get("q") || undefined;
  const locationQuery = searchParams.get("location") || "Hadapsar Pune";
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");

  const resolved = resolveLocationCoords(locationQuery);
  const lat = latParam ? Number(latParam) : resolved.lat;
  const lng = lngParam ? Number(lngParam) : resolved.lng;

  const state = await getStore();
  let filtered = state.workers.filter((w) => {
    if (trade && trade !== "All" && w.trade.toLowerCase() !== trade.toLowerCase()) return false;
    if (city && city !== "All" && w.city.toLowerCase() !== city.toLowerCase()) return false;
    if (availability && availability !== "All" && w.availability !== availability) return false;
    if (preferredWorkType && preferredWorkType !== "All" && w.preferredWorkType !== preferredWorkType) return false;
    if (w.trustScore < minTrust) return false;
    if (w.ratingAvg < minRating) return false;
    if (w.experienceYears < minExp) return false;
    if (q) {
      const lower = q.toLowerCase();
      const hay = `${w.fullName} ${w.trade} ${w.skills.join(" ")} ${w.locality} ${w.city} ${w.bio}`.toLowerCase();
      if (!hay.includes(lower)) return false;
    }
    return true;
  });

  if (filtered.length === 0 && q) {
    // Broaden if strict substring missed; let semantic matcher rank
    filtered = state.workers;
  }

  const matches = (
    await runHybridJobMatching(filtered, state.portfolioItems, {
      trade,
      lat,
      lng,
      queryText: q,
    })
  ).map((m) => {
    const safeCoords = getPrivacyAwareCoords(
      m.worker.id,
      m.worker.latitude,
      m.worker.longitude,
      m.worker.shareLiveLocation
    );
    return {
      ...m,
      worker: {
        ...m.worker,
        latitude: safeCoords.lat,
        longitude: safeCoords.lng,
      },
    };
  });

  return NextResponse.json({
    workers: matches,
    searchCenter: { lat, lng, label: resolved.locality },
    totalCount: matches.length,
  });
}

export async function POST(req: Request) {
  const rl = checkRateLimit("workers_post");
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = CreateWorkerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await createOrUpdateWorker({
      ...parsed.data,
      trade: parsed.data.trade as TradeType,
    });

    await setSessionCookie({
      profileId: result.worker.profileId,
      workerId: result.worker.id,
      fullName: result.worker.fullName,
      role: "worker",
      language: result.worker.languages[0] || "mr",
      phoneMasked: result.worker.phoneMasked,
    });

    return NextResponse.json(
      {
        ok: true,
        worker: result.worker,
        passport: result.passport,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to create worker profile" }, { status: 500 });
  }
}
