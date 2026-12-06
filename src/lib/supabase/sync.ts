import { createSupabaseAdminClient } from "./admin";
import type {
  AppNotification,
  FraudAlert,
  JobApplication,
  JobPosting,
  PortfolioItem,
  VerifiedReview,
  WorkerProfile,
  WorkPassportRecord,
} from "@/types/domain";
import type { StoreState } from "../store";

/**
 * Uploads a base64 data URL to Supabase Storage bucket `portfolio-evidence` when configured.
 * Returns the public URL if upload succeeds, or null to fall back cleanly.
 */
export async function uploadPortfolioMediaToSupabase(
  dataUrl: string,
  filePrefix: string
): Promise<string | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;

  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) return null;

  const mime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  const ext = mime.split("/")[1]?.replace("+xml", "") || "bin";
  const path = `${filePrefix}-${Date.now()}.${ext}`;

  try {
    const { error } = await supabase.storage
      .from("portfolio-evidence")
      .upload(path, buffer, { contentType: mime, upsert: true });
    if (error) return null;

    const { data } = supabase.storage.from("portfolio-evidence").getPublicUrl(path);
    return data.publicUrl || null;
  } catch {
    return null;
  }
}

export async function syncWorkerToSupabase(worker: WorkerProfile): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return;
  try {
    await supabase.from("workers").upsert(
      {
        passport_code: worker.passportCode,
        full_name: worker.fullName,
        avatar_url: worker.avatarUrl,
        trade: worker.trade,
        skills: worker.skills,
        experience_years: worker.experienceYears,
        daily_rate_inr: worker.dailyRateInr,
        city: worker.city,
        locality: worker.locality,
        latitude: worker.latitude,
        longitude: worker.longitude,
        share_live_location: worker.shareLiveLocation,
        availability: worker.availability,
        bio: worker.bio,
        languages: worker.languages,
        verification_status: worker.verificationStatus,
        simulated_ekyc_verified: worker.simulatedEkycVerified,
        trust_score: worker.trustScore,
        trust_breakdown: worker.trustBreakdown,
        response_rate: worker.responseRate,
        completed_jobs_count: worker.completedJobsCount,
        rating_avg: worker.ratingAvg,
        rating_count: worker.ratingCount,
        voice_onboarded: worker.voiceOnboarded,
        onboarding_seconds: worker.onboardingSeconds ?? null,
        privacy_settings: worker.privacySettings,
        is_seeded: worker.isSeeded,
      },
      { onConflict: "passport_code" }
    );
  } catch {
    // Keep local store operational if table isn't migrated yet
  }
}

export async function syncPassportToSupabase(passport: WorkPassportRecord): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return;
  try {
    const { data: workerRow } = await supabase
      .from("workers")
      .select("id")
      .eq("passport_code", passport.passportCode)
      .maybeSingle();
    if (!workerRow?.id) return;

    await supabase.from("work_passports").upsert(
      {
        passport_code: passport.passportCode,
        worker_id: workerRow.id,
        credential_jwt: passport.credentialJwt,
        public_jwk: passport.publicJwk,
        issuer: passport.issuer,
        status: passport.status,
        is_simulated_verification: passport.isSimulatedVerification,
        issued_at: passport.issuedAt,
        expires_at: passport.expiresAt,
        revoked_at: passport.revokedAt ?? null,
        revocation_reason: passport.revocationReason ?? null,
      },
      { onConflict: "passport_code" }
    );
  } catch {
    // Graceful fallback
  }
}

export async function syncPortfolioToSupabase(
  item: PortfolioItem,
  passportCode: string
): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return;
  try {
    const { data: workerRow } = await supabase
      .from("workers")
      .select("id")
      .eq("passport_code", passportCode)
      .maybeSingle();
    if (!workerRow?.id) return;

    await supabase.from("portfolio_items").insert({
      worker_id: workerRow.id,
      title: item.title,
      description: item.description,
      trade: item.trade,
      detected_skills: item.detectedSkills,
      image_url: item.imageUrl,
      image_hash: item.imageHash,
      ai_confidence: item.aiConfidence,
      ai_analyzed: item.aiAnalyzed,
      human_confirmed: item.humanConfirmed,
      duplicate_flagged: item.duplicateFlagged,
      status: item.status,
    });
  } catch {
    // Graceful fallback
  }
}

export async function syncFullSeedToSupabaseIfEmpty(state: StoreState): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return;
  try {
    const { count } = await supabase
      .from("workers")
      .select("*", { count: "exact", head: true });
    if (count && count > 0) return;

    for (const w of state.workers) {
      await syncWorkerToSupabase(w);
    }
    for (const pp of state.passports) {
      await syncPassportToSupabase(pp);
    }
  } catch {
    // Graceful fallback
  }
}

export async function syncJobToSupabase(job: JobPosting): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return;
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .limit(1)
      .maybeSingle();
    if (!profile?.id) return;

    await supabase.from("jobs").insert({
      customer_id: profile.id,
      customer_name: job.customerName,
      title: job.title,
      description: job.description,
      trade: job.trade,
      required_skills: job.requiredSkills,
      city: job.city,
      locality: job.locality,
      latitude: job.latitude,
      longitude: job.longitude,
      estimated_duration: job.estimatedDuration,
      indicative_budget_min: job.indicativeBudgetMin,
      indicative_budget_max: job.indicativeBudgetMax,
      payment_terms: job.paymentTerms,
      safety_notes: job.safetyNotes,
      status: job.status,
      ai_generated: job.aiGenerated,
      is_seeded: job.isSeeded,
    });
  } catch {
    // Graceful fallback
  }
}

export async function queryNearbyWorkersViaPostGis(
  lat: number,
  lng: number,
  radiusKm: number,
  trade?: string
): Promise<{ passportCode: string; distanceKm: number }[] | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc("find_nearby_workers", {
      search_lat: lat,
      search_lng: lng,
      radius_km: radiusKm,
      filter_trade: trade && trade !== "All" ? trade : null,
    });
    if (error || !Array.isArray(data)) return null;
    return data.map((row: { passport_code: string; distance_km: number }) => ({
      passportCode: row.passport_code,
      distanceKm: row.distance_km,
    }));
  } catch {
    return null;
  }
}

export type SupabaseUnusedGuard =
  | JobApplication
  | VerifiedReview
  | FraudAlert
  | AppNotification;
