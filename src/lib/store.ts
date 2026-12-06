import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { issueWorkPassportCredential } from "./passport";
import { buildSeedDataset } from "./seed-data";
import { calculateTrustScore } from "./trust-score";
import { resolveLocationCoords } from "./geo";
import { computeImageSha256, maskEmailAddress, maskPhoneNumber, sanitizeText } from "./security";
import {
  hydrateStoreFromSupabase,
  syncFullSeedToSupabaseIfEmpty,
  syncJobToSupabase,
  syncPassportToSupabase,
  syncPortfolioToSupabase,
  syncWorkerToSupabase,
} from "./supabase/sync";
import type {
  AppLanguage,
  AppNotification,
  FraudAlert,
  JobApplication,
  JobPosting,
  PipelineStatus,
  PlatformMetrics,
  PortfolioItem,
  PreferredWorkType,
  PrivacySettings,
  TradeType,
  UserProfile,
  UserRole,
  VerifiedReview,
  WorkerProfile,
  WorkPassportRecord,
} from "@/types/domain";

export interface LocalAuthAccount {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  role: UserRole;
  emailVerified: boolean;
  createdAt: string;
}

export interface StoreState {
  users: UserProfile[];
  workers: WorkerProfile[];
  portfolioItems: PortfolioItem[];
  passports: WorkPassportRecord[];
  jobs: JobPosting[];
  applications: JobApplication[];
  reviews: VerifiedReview[];
  fraudAlerts: FraudAlert[];
  notifications: AppNotification[];
  authAccounts?: LocalAuthAccount[];
}

declare global {
  // eslint-disable-next-line no-var
  var __kaamSetuStore: StoreState | undefined;
  // eslint-disable-next-line no-var
  var __kaamSetuInitPromise: Promise<StoreState> | undefined;
}

const STORE_FILE = path.join(process.cwd(), ".kaam-setu-data", "store.json");

function saveStoreToDisk(state: StoreState): void {
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2));
  } catch {
    // Graceful no-op in read-only runtimes
  }
}

async function initStore(): Promise<StoreState> {
  if (global.__kaamSetuStore) return global.__kaamSetuStore;

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, "utf-8")) as StoreState;
      if (raw && Array.isArray(raw.workers) && raw.workers.length >= 20) {
        global.__kaamSetuStore = raw;
        return raw;
      }
    }
  } catch {
    // Fall back to fresh seed
  }

  const seed = buildSeedDataset();
  const hydrated = await hydrateStoreFromSupabase();

  const workers = hydrated?.workers && hydrated.workers.length > 0 ? hydrated.workers : seed.workers;
  const passports =
    hydrated?.passports && hydrated.passports.length > 0
      ? hydrated.passports
      : await Promise.all(workers.map((w) => issueWorkPassportCredential(w, "active")));

  const state: StoreState = {
    users: seed.users,
    workers,
    portfolioItems:
      hydrated?.portfolioItems && hydrated.portfolioItems.length > 0
        ? hydrated.portfolioItems
        : seed.portfolioItems,
    passports,
    jobs: hydrated?.jobs && hydrated.jobs.length > 0 ? hydrated.jobs : seed.jobs,
    applications: seed.applications,
    reviews: seed.reviews,
    fraudAlerts: seed.fraudAlerts,
    notifications: seed.notifications,
    authAccounts: [],
  };

  global.__kaamSetuStore = state;
  saveStoreToDisk(state);
  if (!hydrated) {
    void syncFullSeedToSupabaseIfEmpty(state);
  }
  return state;
}

export async function getStore(): Promise<StoreState> {
  if (global.__kaamSetuStore) return global.__kaamSetuStore;
  if (!global.__kaamSetuInitPromise) {
    global.__kaamSetuInitPromise = initStore();
  }
  return global.__kaamSetuInitPromise;
}

function recalculateWorkerTrust(state: StoreState, workerId: string): WorkerProfile | null {
  const worker = state.workers.find((w) => w.id === workerId);
  if (!worker) return null;
  const items = state.portfolioItems.filter((p) => p.workerId === workerId);
  const breakdown = calculateTrustScore({
    simulatedEkycVerified: worker.simulatedEkycVerified,
    verificationStatus: worker.verificationStatus,
    portfolioItems: items,
    completedJobsCount: worker.completedJobsCount,
    ratingAvg: worker.ratingAvg,
    ratingCount: worker.ratingCount,
    fullName: worker.fullName,
    trade: worker.trade,
    skills: worker.skills,
    bio: worker.bio,
    city: worker.city,
    locality: worker.locality,
    experienceYears: worker.experienceYears,
    responseRate: worker.responseRate,
  });
  worker.trustScore = breakdown.total;
  worker.trustBreakdown = breakdown;
  return worker;
}

export async function getWorkerByIdOrCode(idOrCode: string): Promise<WorkerProfile | null> {
  const state = await getStore();
  return (
    state.workers.find(
      (w) =>
        w.id === idOrCode ||
        w.passportCode.toLowerCase() === idOrCode.toLowerCase()
    ) || null
  );
}

export async function createOrUpdateWorker(input: {
  fullName: string;
  email?: string;
  phone?: string;
  trade: TradeType;
  skills: string[];
  experienceYears: number;
  dailyRateInr: number;
  preferredWorkType?: PreferredWorkType;
  city: string;
  locality: string;
  availability?: WorkerProfile["availability"];
  bio: string;
  languages?: AppLanguage[];
  voiceOnboarded?: boolean;
  onboardingSeconds?: number;
  simulatedEkycVerified?: boolean;
}): Promise<{ worker: WorkerProfile; passport: WorkPassportRecord }> {
  const state = await getStore();
  const idx = state.workers.length + 101;
  const cityCode = input.city.slice(0, 3).toUpperCase() || "IND";
  const passportCode = `KS-IN-${cityCode}-${String(idx).padStart(6, "0")}`;
  const coords = resolveLocationCoords(`${input.locality} ${input.city}`);
  const id = `wrk_live_${Date.now().toString(36)}`;
  const profileId = `prof_live_${Date.now().toString(36)}`;

  const initials = sanitizeText(input.fullName, 60)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "K")
    .join("");

  const avatarSvg = `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" rx="48" fill="#0f766e"/><text x="120" y="138" text-anchor="middle" font-family="system-ui,sans-serif" font-size="64" font-weight="700" fill="#ffffff">${initials || "KS"}</text></svg>`
  )}`;

  const cleanSkills = input.skills.map((s) => sanitizeText(s, 40)).filter(Boolean);
  const worker: WorkerProfile = {
    id,
    profileId,
    passportCode,
    fullName: sanitizeText(input.fullName, 80),
    avatarUrl: avatarSvg,
    phoneMasked: input.email
      ? maskEmailAddress(input.email)
      : maskPhoneNumber(input.phone || "9823000199"),
    trade: input.trade,
    skills: cleanSkills.length > 0 ? cleanSkills : [input.trade],
    experienceYears: Math.max(0.5, Number(input.experienceYears) || 1),
    dailyRateInr: Math.max(300, Number(input.dailyRateInr) || 750),
    preferredWorkType: input.preferredWorkType || "daily",
    city: sanitizeText(input.city, 40) || coords.city,
    locality: sanitizeText(input.locality, 50) || coords.locality,
    latitude: coords.lat,
    longitude: coords.lng,
    shareLiveLocation: false,
    availability: input.availability || "available",
    bio: sanitizeText(input.bio, 400),
    languages: input.languages && input.languages.length > 0 ? input.languages : ["mr", "hi"],
    verificationStatus: input.simulatedEkycVerified ? "verified_demo" : "pending",
    simulatedEkycVerified: Boolean(input.simulatedEkycVerified),
    trustScore: 45,
    trustBreakdown: calculateTrustScore({
      simulatedEkycVerified: Boolean(input.simulatedEkycVerified),
      verificationStatus: input.simulatedEkycVerified ? "verified_demo" : "pending",
      portfolioItems: [],
      completedJobsCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      fullName: input.fullName,
      trade: input.trade,
      skills: cleanSkills,
      bio: input.bio,
      city: input.city,
      locality: input.locality,
      experienceYears: input.experienceYears,
      responseRate: 90,
    }),
    responseRate: 90,
    completedJobsCount: 0,
    ratingAvg: 0,
    ratingCount: 0,
    voiceOnboarded: Boolean(input.voiceOnboarded),
    onboardingSeconds: input.onboardingSeconds,
    privacySettings: {
      showPhoneAfterHire: true,
      showExactLocation: false,
      showEarnings: false,
      publicPassport: true,
    },
    isSeeded: false,
    createdAt: new Date().toISOString(),
  };

  state.users.unshift({
    id: profileId,
    fullName: worker.fullName,
    phoneMasked: worker.phoneMasked,
    role: "worker",
    preferredLanguage: worker.languages[0] || "mr",
    city: worker.city,
    locality: worker.locality,
    locationConsent: false,
    dataConsent: true,
    isSeeded: false,
    createdAt: worker.createdAt,
  });

  state.workers.unshift(worker);
  recalculateWorkerTrust(state, worker.id);
  const passport = await issueWorkPassportCredential(worker, "active");
  state.passports.unshift(passport);
  saveStoreToDisk(state);
  void syncWorkerToSupabase(worker);
  void syncPassportToSupabase(passport);
  return { worker, passport };
}

export async function addPortfolioEvidence(input: {
  workerId: string;
  title: string;
  description: string;
  trade: TradeType;
  detectedSkills: string[];
  imageUrl: string;
  beforeImageUrl?: string;
  videoUrl?: string;
  aiConfidence: number;
  humanConfirmed: boolean;
}): Promise<{ item: PortfolioItem; duplicateDetected: boolean; worker: WorkerProfile | null }> {
  const state = await getStore();
  const imageHash = computeImageSha256(input.imageUrl);
  const duplicateDetected = state.portfolioItems.some(
    (p) => p.imageHash === imageHash
  );

  const item: PortfolioItem = {
    id: `pf_live_${Date.now().toString(36)}`,
    workerId: input.workerId,
    title: sanitizeText(input.title, 100),
    description: sanitizeText(input.description, 400),
    trade: input.trade,
    detectedSkills: input.detectedSkills.slice(0, 6),
    imageUrl: input.imageUrl,
    beforeImageUrl: input.beforeImageUrl,
    videoUrl: input.videoUrl,
    imageHash,
    aiConfidence: input.aiConfidence,
    aiAnalyzed: true,
    humanConfirmed: input.humanConfirmed,
    duplicateFlagged: duplicateDetected,
    status: duplicateDetected ? "flagged" : input.humanConfirmed ? "verified" : "pending",
    createdAt: new Date().toISOString(),
  };

  state.portfolioItems.unshift(item);

  if (duplicateDetected) {
    state.fraudAlerts.unshift({
      id: `fa_live_${Date.now().toString(36)}`,
      targetType: "portfolio",
      targetId: item.id,
      workerId: input.workerId,
      severity: "medium",
      alertType: "duplicate_image_hash",
      signalSummary:
        "Review Signal: Uploaded portfolio photo matches an existing image hash. Flagged for admin review; not automatic proof of misconduct.",
      metadata: { imageHash },
      status: "open",
      createdAt: new Date().toISOString(),
    });
  }

  const worker = recalculateWorkerTrust(state, input.workerId);
  if (worker) {
    const newPassport = await issueWorkPassportCredential(worker, "active");
    const existingIdx = state.passports.findIndex((p) => p.workerId === worker.id);
    if (existingIdx >= 0) state.passports[existingIdx] = newPassport;
    else state.passports.unshift(newPassport);
    void syncPortfolioToSupabase(item, worker.passportCode);
    void syncWorkerToSupabase(worker);
    void syncPassportToSupabase(newPassport);
  }
  saveStoreToDisk(state);
  return { item, duplicateDetected, worker };
}

export async function createJobPosting(input: {
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  trade: TradeType;
  requiredSkills: string[];
  city: string;
  locality: string;
  estimatedDuration: string;
  indicativeBudgetMin: number;
  indicativeBudgetMax: number;
  paymentTerms?: string;
  safetyNotes?: string;
  aiGenerated?: boolean;
}): Promise<JobPosting> {
  const state = await getStore();
  const coords = resolveLocationCoords(`${input.locality} ${input.city}`);
  const job: JobPosting = {
    id: `job_live_${Date.now().toString(36)}`,
    customerId: input.customerId,
    customerName: sanitizeText(input.customerName, 80),
    title: sanitizeText(input.title, 120),
    description: sanitizeText(input.description, 600),
    trade: input.trade,
    requiredSkills: input.requiredSkills.map((s) => sanitizeText(s, 40)),
    city: sanitizeText(input.city, 40) || coords.city,
    locality: sanitizeText(input.locality, 50) || coords.locality,
    latitude: coords.lat,
    longitude: coords.lng,
    estimatedDuration: sanitizeText(input.estimatedDuration, 50) || "1 day",
    indicativeBudgetMin: Math.max(300, Number(input.indicativeBudgetMin) || 700),
    indicativeBudgetMax: Math.max(400, Number(input.indicativeBudgetMax) || 1200),
    paymentTerms:
      sanitizeText(input.paymentTerms || "", 200) ||
      "Paid upon milestone/completion via UPI or cash.",
    safetyNotes:
      sanitizeText(input.safetyNotes || "", 200) ||
      "Verify site electrical/water isolation before starting.",
    status: "open",
    aiGenerated: Boolean(input.aiGenerated),
    isSeeded: false,
    createdAt: new Date().toISOString(),
  };

  state.jobs.unshift(job);
  saveStoreToDisk(state);
  void syncJobToSupabase(job);
  return job;
}

export async function applyOrHireWorker(input: {
  jobId: string;
  workerId: string;
  matchScore?: number;
  matchReasons?: string[];
  coverNote?: string;
  initialStatus?: PipelineStatus;
}): Promise<JobApplication> {
  const state = await getStore();
  const existing = state.applications.find(
    (a) => a.jobId === input.jobId && a.workerId === input.workerId
  );
  if (existing) {
    if (input.initialStatus) {
      existing.status = input.initialStatus;
      existing.updatedAt = new Date().toISOString();
      saveStoreToDisk(state);
    }
    return existing;
  }

  const app: JobApplication = {
    id: `app_live_${Date.now().toString(36)}`,
    jobId: input.jobId,
    workerId: input.workerId,
    status: input.initialStatus || "applied",
    matchScore: input.matchScore ?? 85,
    matchReasons: input.matchReasons || ["Direct application via KAAM-SETU"],
    coverNote: sanitizeText(input.coverNote || "Ready and available for this job.", 300),
    workerConfirmedComplete: false,
    customerConfirmedComplete: false,
    phoneConsentGranted: input.initialStatus === "hired",
    fairAgreementAccepted: input.initialStatus === "hired",
    appliedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  state.applications.unshift(app);
  const worker = state.workers.find((w) => w.id === input.workerId);
  const job = state.jobs.find((j) => j.id === input.jobId);
  if (worker && job) {
    state.notifications.unshift({
      id: `notif_${Date.now().toString(36)}`,
      profileId: job.customerId,
      title: `${worker.fullName} (${app.status})`,
      message: `${worker.trade} is now ${app.status} for "${job.title}".`,
      category: "pipeline",
      link: "/pipeline",
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    state.notifications.unshift({
      id: `notif_w_${Date.now().toString(36)}`,
      profileId: worker.profileId,
      title: `Job Update: ${job.title}`,
      message: `Application status is ${app.status.replace("_", " ")}.`,
      category: "pipeline",
      link: "/pipeline",
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  saveStoreToDisk(state);
  return app;
}

const VALID_TRANSITIONS: Record<PipelineStatus, PipelineStatus[]> = {
  applied: ["shortlisted", "hired", "rejected"],
  shortlisted: ["hired", "rejected"],
  hired: ["in_progress", "completed", "rejected"],
  in_progress: ["completed"],
  completed: ["reviewed"],
  reviewed: [],
  rejected: [],
};

export async function transitionApplicationStatus(input: {
  applicationId: string;
  nextStatus: PipelineStatus;
  actorRole: UserRole;
  fairAgreementAccepted?: boolean;
}): Promise<{ application: JobApplication | null; error?: string }> {
  const state = await getStore();
  const app = state.applications.find((a) => a.id === input.applicationId);
  if (!app) return { application: null, error: "Application not found" };

  if (
    app.status !== input.nextStatus &&
    !VALID_TRANSITIONS[app.status].includes(input.nextStatus)
  ) {
    return {
      application: null,
      error: `Invalid pipeline transition from ${app.status} to ${input.nextStatus}`,
    };
  }

  if (input.nextStatus === "hired") {
    app.phoneConsentGranted = true;
    if (input.fairAgreementAccepted !== undefined) {
      app.fairAgreementAccepted = input.fairAgreementAccepted;
    }
  }

  if (input.nextStatus === "completed") {
    if (input.actorRole === "worker") app.workerConfirmedComplete = true;
    else if (input.actorRole === "customer") app.customerConfirmedComplete = true;
    else {
      app.workerConfirmedComplete = true;
      app.customerConfirmedComplete = true;
    }
    // In live demo, confirming completion moves status to completed and increments worker record when customer or both confirm
    app.status = "completed";
    const job = state.jobs.find((j) => j.id === app.jobId);
    if (job) job.status = "completed";

    const worker = state.workers.find((w) => w.id === app.workerId);
    if (worker) {
      worker.completedJobsCount += 1;
      recalculateWorkerTrust(state, worker.id);
      const refreshed = await issueWorkPassportCredential(worker, "active");
      const ppIdx = state.passports.findIndex((p) => p.workerId === worker.id);
      if (ppIdx >= 0) state.passports[ppIdx] = refreshed;
    }
  } else {
    app.status = input.nextStatus;
    if (input.nextStatus === "in_progress") {
      const job = state.jobs.find((j) => j.id === app.jobId);
      if (job) job.status = "in_progress";
    }
  }

  app.updatedAt = new Date().toISOString();
  const job = state.jobs.find((j) => j.id === app.jobId);
  const worker = state.workers.find((w) => w.id === app.workerId);
  if (job && worker) {
    state.notifications.unshift({
      id: `notif_tr_${Date.now().toString(36)}`,
      profileId: input.actorRole === "worker" ? job.customerId : worker.profileId,
      title: `Pipeline: ${app.status.replace("_", " ").toUpperCase()}`,
      message: `"${job.title}" updated to ${app.status.replace("_", " ")} for ${worker.fullName}.`,
      category: "pipeline",
      link: "/pipeline",
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  saveStoreToDisk(state);
  return { application: app };
}

export async function submitVerifiedReview(input: {
  applicationId: string;
  customerId: string;
  customerName: string;
  rating: number;
  qualityScore: number;
  punctualityScore: number;
  behaviorScore: number;
  comment: string;
}): Promise<{ review: VerifiedReview | null; worker: WorkerProfile | null; error?: string }> {
  const state = await getStore();
  const app = state.applications.find((a) => a.id === input.applicationId);
  if (!app) return { review: null, worker: null, error: "Hiring record not found." };
  if (app.status !== "completed" && app.status !== "reviewed") {
    return {
      review: null,
      worker: null,
      error: "Verified reviews are only unlocked after job completion is confirmed.",
    };
  }
  const already = state.reviews.find((r) => r.applicationId === input.applicationId);
  if (already) {
    return { review: null, worker: null, error: "A verified review already exists for this job." };
  }

  const normalizedComment = sanitizeText(input.comment, 500);
  const duplicateReviewText = state.reviews.some(
    (r) => r.comment.trim().toLowerCase() === normalizedComment.toLowerCase()
  );

  const clampedRating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const review: VerifiedReview = {
    id: `rev_live_${Date.now().toString(36)}`,
    jobId: app.jobId,
    applicationId: app.id,
    workerId: app.workerId,
    customerId: input.customerId,
    customerName: sanitizeText(input.customerName, 80),
    rating: clampedRating,
    qualityScore: Math.min(5, Math.max(1, input.qualityScore)),
    punctualityScore: Math.min(5, Math.max(1, input.punctualityScore)),
    behaviorScore: Math.min(5, Math.max(1, input.behaviorScore)),
    comment: normalizedComment,
    isVerifiedHire: true,
    flaggedSuspicious: duplicateReviewText,
    createdAt: new Date().toISOString(),
  };

  if (duplicateReviewText) {
    state.fraudAlerts.unshift({
      id: `fa_rev_${Date.now().toString(36)}`,
      targetType: "review",
      targetId: review.id,
      workerId: app.workerId,
      severity: "low",
      alertType: "duplicate_review_phrasing",
      signalSummary:
        "Review Signal: Newly submitted review matches existing review wording. Marked for human verification.",
      metadata: { applicationId: app.id },
      status: "open",
      createdAt: new Date().toISOString(),
    });
  }

  state.reviews.unshift(review);
  app.status = "reviewed";
  app.updatedAt = new Date().toISOString();

  const worker = state.workers.find((w) => w.id === app.workerId) || null;
  if (worker) {
    const totalSum = worker.ratingAvg * worker.ratingCount + clampedRating;
    worker.ratingCount += 1;
    worker.ratingAvg = Number((totalSum / worker.ratingCount).toFixed(2));
    recalculateWorkerTrust(state, worker.id);
    const refreshed = await issueWorkPassportCredential(worker, "active");
    const ppIdx = state.passports.findIndex((p) => p.workerId === worker.id);
    if (ppIdx >= 0) state.passports[ppIdx] = refreshed;
    state.notifications.unshift({
      id: `notif_rev_${Date.now().toString(36)}`,
      profileId: worker.profileId,
      title: `New ${clampedRating}★ Verified Review`,
      message: `${review.customerName} left a verified review. Trust Score is now ${worker.trustScore}/100.`,
      category: "trust",
      link: `/workers/${worker.id}`,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    void syncWorkerToSupabase(worker);
    void syncPassportToSupabase(refreshed);
  }

  saveStoreToDisk(state);
  return { review, worker };
}

export async function updateWorkerSettings(input: {
  workerId: string;
  fullName?: string;
  trade?: TradeType;
  skills?: string[];
  experienceYears?: number;
  dailyRateInr?: number;
  city?: string;
  locality?: string;
  bio?: string;
  availability?: WorkerProfile["availability"];
  preferredWorkType?: PreferredWorkType;
  privacySettings?: Partial<PrivacySettings>;
  simulatedEkycVerified?: boolean;
  verificationStatus?: WorkerProfile["verificationStatus"];
}): Promise<WorkerProfile | null> {
  const state = await getStore();
  const worker = state.workers.find((w) => w.id === input.workerId);
  if (!worker) return null;

  if (input.fullName && input.fullName.trim().length >= 2) {
    worker.fullName = sanitizeText(input.fullName, 80);
  }
  if (input.trade) worker.trade = input.trade;
  if (input.skills && input.skills.length > 0) {
    worker.skills = input.skills.map((s) => sanitizeText(s, 40)).filter(Boolean);
  }
  if (typeof input.experienceYears === "number" && input.experienceYears > 0) {
    worker.experienceYears = input.experienceYears;
  }
  if (typeof input.dailyRateInr === "number" && input.dailyRateInr >= 300) {
    worker.dailyRateInr = input.dailyRateInr;
  }
  if (input.city || input.locality) {
    const nextCity = input.city ? sanitizeText(input.city, 40) : worker.city;
    const nextLocality = input.locality ? sanitizeText(input.locality, 50) : worker.locality;
    const coords = resolveLocationCoords(`${nextLocality} ${nextCity}`);
    worker.city = nextCity;
    worker.locality = nextLocality;
    worker.latitude = coords.lat;
    worker.longitude = coords.lng;
  }
  if (typeof input.bio === "string" && input.bio.trim().length >= 5) {
    worker.bio = sanitizeText(input.bio, 400);
  }
  if (input.availability) worker.availability = input.availability;
  if (input.preferredWorkType) worker.preferredWorkType = input.preferredWorkType;
  if (input.privacySettings) {
    worker.privacySettings = { ...worker.privacySettings, ...input.privacySettings };
    worker.shareLiveLocation = worker.privacySettings.showExactLocation;
  }
  if (typeof input.simulatedEkycVerified === "boolean") {
    worker.simulatedEkycVerified = input.simulatedEkycVerified;
    worker.verificationStatus = input.simulatedEkycVerified ? "verified_demo" : "pending";
  }
  if (input.verificationStatus) {
    worker.verificationStatus = input.verificationStatus;
    if (input.verificationStatus === "verified_demo") worker.simulatedEkycVerified = true;
  }

  recalculateWorkerTrust(state, worker.id);
  const refreshed = await issueWorkPassportCredential(worker, "active");
  const ppIdx = state.passports.findIndex((p) => p.workerId === worker.id);
  if (ppIdx >= 0) state.passports[ppIdx] = refreshed;

  saveStoreToDisk(state);
  void syncWorkerToSupabase(worker);
  void syncPassportToSupabase(refreshed);
  return worker;
}

export async function updatePassportStatus(
  passportCode: string,
  status: "active" | "revoked",
  reason?: string
): Promise<WorkPassportRecord | null> {
  const state = await getStore();
  const passport = state.passports.find(
    (p) => p.passportCode.toLowerCase() === passportCode.toLowerCase()
  );
  if (!passport) return null;

  if (status === "revoked") {
    passport.status = "revoked";
    passport.revokedAt = new Date().toISOString();
    passport.revocationReason = sanitizeText(reason || "Revoked by admin/worker request", 200);
  } else {
    const worker = state.workers.find((w) => w.id === passport.workerId);
    if (worker) {
      const reissued = await issueWorkPassportCredential(worker, "active");
      const idx = state.passports.findIndex((p) => p.id === passport.id);
      if (idx >= 0) state.passports[idx] = reissued;
      saveStoreToDisk(state);
      return reissued;
    }
  }
  saveStoreToDisk(state);
  return passport;
}

export async function resolveFraudAlert(
  alertId: string,
  status: FraudAlert["status"]
): Promise<FraudAlert | null> {
  const state = await getStore();
  const alert = state.fraudAlerts.find((a) => a.id === alertId);
  if (!alert) return null;
  alert.status = status;
  saveStoreToDisk(state);
  return alert;
}

export async function listNotifications(profileId?: string): Promise<AppNotification[]> {
  const state = await getStore();
  if (!profileId) return state.notifications.slice(0, 20);
  const matched = state.notifications.filter((n) => n.profileId === profileId);
  return (matched.length > 0 ? matched : state.notifications).slice(0, 20);
}

export async function markNotificationsRead(notificationId?: string, profileId?: string): Promise<void> {
  const state = await getStore();
  state.notifications.forEach((n) => {
    if (notificationId && n.id === notificationId) n.isRead = true;
    else if (!notificationId && (!profileId || n.profileId === profileId)) n.isRead = true;
  });
  saveStoreToDisk(state);
}

export async function registerLocalAuthAccount(input: {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
}): Promise<{ account?: LocalAuthAccount; error?: string }> {
  const state = await getStore();
  if (!state.authAccounts) state.authAccounts = [];
  const normEmail = input.email.trim().toLowerCase();
  if (state.authAccounts.some((a) => a.email === normEmail)) {
    return { error: "An account with this email already exists. Please sign in instead." };
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(input.password, salt, 64).toString("hex");
  const account: LocalAuthAccount = {
    id: `auth_${Date.now().toString(36)}`,
    email: normEmail,
    passwordHash: `${salt}:${hash}`,
    fullName: sanitizeText(input.fullName, 80),
    role: input.role,
    emailVerified: false,
    createdAt: new Date().toISOString(),
  };
  state.authAccounts.unshift(account);
  saveStoreToDisk(state);
  return { account };
}

export async function verifyLocalAuthAccount(
  email: string,
  password: string
): Promise<{ account?: LocalAuthAccount; error?: string }> {
  const state = await getStore();
  const normEmail = email.trim().toLowerCase();
  const account = (state.authAccounts || []).find((a) => a.email === normEmail);
  if (!account) {
    return { error: "Invalid email or password." };
  }
  const [salt, storedHex] = account.passwordHash.split(":");
  if (!salt || !storedHex) return { error: "Invalid stored password format." };
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHex, "hex");
  if (derived.length !== stored.length || !crypto.timingSafeEqual(derived, stored)) {
    return { error: "Invalid email or password." };
  }
  return { account };
}

export async function markLocalAuthEmailVerified(email: string): Promise<LocalAuthAccount | null> {
  const state = await getStore();
  const normEmail = email.trim().toLowerCase();
  const account = (state.authAccounts || []).find((a) => a.email === normEmail) || null;
  if (account) {
    account.emailVerified = true;
    saveStoreToDisk(state);
  }
  return account;
}

export async function computePlatformMetrics(): Promise<PlatformMetrics> {
  const state = await getStore();
  const seededWorkers = state.workers.filter((w) => w.isSeeded);
  const liveWorkers = state.workers.filter((w) => !w.isSeeded);
  const seededJobs = state.jobs.filter((j) => j.isSeeded);
  const liveJobs = state.jobs.filter((j) => !j.isSeeded);

  const avg = (nums: number[]) =>
    nums.length === 0 ? 0 : Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);

  const seededCompleted = seededWorkers.reduce((s, w) => s + w.completedJobsCount, 0);
  const liveCompleted = liveWorkers.reduce((s, w) => s + w.completedJobsCount, 0) +
    state.applications.filter((a) => !a.id.startsWith("app_0") && (a.status === "completed" || a.status === "reviewed")).length;

  return {
    seeded: {
      workersOnboarded: seededWorkers.length,
      jobsPosted: seededJobs.length,
      completedJobs: seededCompleted,
      successfulHires: state.applications.filter((a) => a.id.startsWith("app_0") && ["hired", "in_progress", "completed", "reviewed"].includes(a.status)).length + seededCompleted,
      verifiedPortfolios: state.portfolioItems.filter((p) => p.id.startsWith("pf_") && !p.id.startsWith("pf_live_") && p.status === "verified").length,
      voiceCreatedProfiles: seededWorkers.filter((w) => w.voiceOnboarded).length,
      avgOnboardingSeconds: avg(seededWorkers.map((w) => w.onboardingSeconds).filter((v): v is number => typeof v === "number")),
      avgResponseRate: avg(seededWorkers.map((w) => w.responseRate)),
      estimatedMonthlyUpliftInr: 4200,
    },
    live: {
      workersOnboarded: liveWorkers.length,
      jobsPosted: liveJobs.length,
      completedJobs: liveCompleted,
      successfulHires: state.applications.filter((a) => a.id.startsWith("app_live_") && ["hired", "in_progress", "completed", "reviewed"].includes(a.status)).length,
      verifiedPortfolios: state.portfolioItems.filter((p) => p.id.startsWith("pf_live_") && p.status === "verified").length,
      voiceCreatedProfiles: liveWorkers.filter((w) => w.voiceOnboarded).length,
      avgOnboardingSeconds: avg(liveWorkers.map((w) => w.onboardingSeconds).filter((v): v is number => typeof v === "number")),
      avgResponseRate: avg(liveWorkers.map((w) => w.responseRate)),
      estimatedMonthlyUpliftInr: liveCompleted * 850,
    },
  };
}
