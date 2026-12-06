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

export async function hydrateStoreFromSupabase(): Promise<Partial<StoreState> | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;
  try {
    const [wRes, pRes, jRes, ppRes] = await Promise.all([
      supabase.from("workers").select("*").order("created_at", { ascending: false }),
      supabase.from("portfolio_items").select("*").order("created_at", { ascending: false }),
      supabase.from("jobs").select("*").order("created_at", { ascending: false }),
      supabase.from("work_passports").select("*"),
    ]);

    if (wRes.error || !Array.isArray(wRes.data) || wRes.data.length === 0) {
      return null;
    }

    const workers: WorkerProfile[] = wRes.data.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      profileId: String(row.profile_id || `prof_${row.id}`),
      passportCode: String(row.passport_code),
      fullName: String(row.full_name),
      avatarUrl: String(row.avatar_url || ""),
      phoneMasked: "+91 98XXX •••XX",
      trade: row.trade as WorkerProfile["trade"],
      skills: Array.isArray(row.skills) ? (row.skills as string[]) : [],
      experienceYears: Number(row.experience_years || 1),
      dailyRateInr: Number(row.daily_rate_inr || 750),
      preferredWorkType: "daily",
      city: String(row.city || "Pune"),
      locality: String(row.locality || "Hadapsar"),
      latitude: Number(row.latitude || 18.5089),
      longitude: Number(row.longitude || 73.9259),
      shareLiveLocation: Boolean(row.share_live_location),
      availability: (row.availability as WorkerProfile["availability"]) || "available",
      bio: String(row.bio || ""),
      languages: Array.isArray(row.languages) ? (row.languages as WorkerProfile["languages"]) : ["hi", "mr"],
      verificationStatus: (row.verification_status as WorkerProfile["verificationStatus"]) || "pending",
      simulatedEkycVerified: Boolean(row.simulated_ekyc_verified),
      trustScore: Number(row.trust_score || 50),
      trustBreakdown: (row.trust_breakdown as WorkerProfile["trustBreakdown"]) || {
        total: Number(row.trust_score || 50),
        components: [],
        recommendations: [],
        updatedAt: String(row.trust_updated_at || new Date().toISOString()),
      },
      responseRate: Number(row.response_rate || 90),
      completedJobsCount: Number(row.completed_jobs_count || 0),
      ratingAvg: Number(row.rating_avg || 0),
      ratingCount: Number(row.rating_count || 0),
      voiceOnboarded: Boolean(row.voice_onboarded),
      onboardingSeconds: row.onboarding_seconds ? Number(row.onboarding_seconds) : undefined,
      privacySettings: (row.privacy_settings as WorkerProfile["privacySettings"]) || {
        showPhoneAfterHire: true,
        showExactLocation: false,
        showEarnings: false,
        publicPassport: true,
      },
      isSeeded: Boolean(row.is_seeded),
      createdAt: String(row.created_at || new Date().toISOString()),
    }));

    const portfolioItems: PortfolioItem[] = Array.isArray(pRes.data)
      ? pRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          workerId: String(row.worker_id),
          title: String(row.title),
          description: String(row.description || ""),
          trade: row.trade as PortfolioItem["trade"],
          detectedSkills: Array.isArray(row.detected_skills) ? (row.detected_skills as string[]) : [],
          imageUrl: String(row.image_url),
          imageHash: String(row.image_hash || ""),
          aiConfidence: Number(row.ai_confidence || 0.85),
          aiAnalyzed: Boolean(row.ai_analyzed),
          humanConfirmed: Boolean(row.human_confirmed),
          duplicateFlagged: Boolean(row.duplicate_flagged),
          status: (row.status as PortfolioItem["status"]) || "verified",
          createdAt: String(row.created_at || new Date().toISOString()),
        }))
      : [];

    const jobs: JobPosting[] = Array.isArray(jRes.data)
      ? jRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          customerId: String(row.customer_id),
          customerName: String(row.customer_name || "Customer"),
          title: String(row.title),
          description: String(row.description || ""),
          trade: row.trade as JobPosting["trade"],
          requiredSkills: Array.isArray(row.required_skills) ? (row.required_skills as string[]) : [],
          city: String(row.city || "Pune"),
          locality: String(row.locality || "Hadapsar"),
          latitude: Number(row.latitude || 18.5089),
          longitude: Number(row.longitude || 73.9259),
          estimatedDuration: String(row.estimated_duration || "1 day"),
          indicativeBudgetMin: Number(row.indicative_budget_min || 700),
          indicativeBudgetMax: Number(row.indicative_budget_max || 1200),
          paymentTerms: String(row.payment_terms || ""),
          safetyNotes: String(row.safety_notes || ""),
          status: (row.status as JobPosting["status"]) || "open",
          aiGenerated: Boolean(row.ai_generated),
          isSeeded: Boolean(row.is_seeded),
          createdAt: String(row.created_at || new Date().toISOString()),
        }))
      : [];

    const passports: WorkPassportRecord[] = Array.isArray(ppRes.data)
      ? ppRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          passportCode: String(row.passport_code),
          workerId: String(row.worker_id),
          credentialJwt: String(row.credential_jwt),
          publicJwk: (row.public_jwk as Record<string, unknown>) || {},
          issuer: String(row.issuer || "did:web:kaam-setu.in"),
          status: (row.status as WorkPassportRecord["status"]) || "active",
          isSimulatedVerification: Boolean(row.is_simulated_verification),
          issuedAt: String(row.issued_at || new Date().toISOString()),
          expiresAt: String(row.expires_at || new Date().toISOString()),
          revokedAt: row.revoked_at ? String(row.revoked_at) : null,
          revocationReason: row.revocation_reason ? String(row.revocation_reason) : null,
        }))
      : [];

    return { workers, portfolioItems, jobs, passports };
  } catch {
    return null;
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
