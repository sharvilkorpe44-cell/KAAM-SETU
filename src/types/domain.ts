export type UserRole = "worker" | "customer" | "admin";
export type AppLanguage = "en" | "hi" | "mr";
export type WorkerAvailability = "available" | "busy" | "offline";
export type VerificationState = "unverified" | "pending" | "verified_demo" | "flagged";
export type PipelineStatus =
  | "applied"
  | "shortlisted"
  | "hired"
  | "in_progress"
  | "completed"
  | "reviewed"
  | "rejected";
export type PassportStatus = "active" | "revoked" | "expired";
export type PreferredWorkType = "daily" | "contract" | "hourly";

export type TradeType =
  | "Electrician"
  | "Plumber"
  | "Mason"
  | "Carpenter"
  | "Painter"
  | "Welder"
  | "Tile Setter"
  | "AC Technician"
  | "General Construction";

export interface TrustComponentBreakdown {
  key:
    | "identity_verification"
    | "portfolio_authenticity"
    | "completed_jobs"
    | "customer_ratings"
    | "profile_completeness"
    | "response_rate";
  label: string;
  weight: number;
  score: number;
  explanation: string;
}

export interface TrustScoreResult {
  total: number;
  components: TrustComponentBreakdown[];
  recommendations: string[];
  updatedAt: string;
}

export interface PrivacySettings {
  showPhoneAfterHire: boolean;
  showExactLocation: boolean;
  showEarnings: boolean;
  publicPassport: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  phoneMasked: string;
  role: UserRole;
  preferredLanguage: AppLanguage;
  city: string;
  locality: string;
  locationConsent: boolean;
  dataConsent: boolean;
  isSeeded: boolean;
  createdAt: string;
}

export interface PortfolioItem {
  id: string;
  workerId: string;
  title: string;
  description: string;
  trade: TradeType;
  detectedSkills: string[];
  imageUrl: string;
  beforeImageUrl?: string;
  videoUrl?: string;
  imageHash: string;
  aiConfidence: number;
  aiAnalyzed: boolean;
  humanConfirmed: boolean;
  duplicateFlagged: boolean;
  status: "pending" | "verified" | "flagged";
  createdAt: string;
}

export interface WorkerProfile {
  id: string;
  profileId: string;
  passportCode: string;
  fullName: string;
  avatarUrl: string;
  phoneMasked: string;
  trade: TradeType;
  skills: string[];
  experienceYears: number;
  dailyRateInr: number;
  preferredWorkType: PreferredWorkType;
  city: string;
  locality: string;
  latitude: number;
  longitude: number;
  shareLiveLocation: boolean;
  availability: WorkerAvailability;
  bio: string;
  languages: AppLanguage[];
  verificationStatus: VerificationState;
  simulatedEkycVerified: boolean;
  trustScore: number;
  trustBreakdown: TrustScoreResult;
  responseRate: number;
  completedJobsCount: number;
  ratingAvg: number;
  ratingCount: number;
  voiceOnboarded: boolean;
  onboardingSeconds?: number;
  privacySettings: PrivacySettings;
  isSeeded: boolean;
  createdAt: string;
}

export interface WorkPassportRecord {
  id: string;
  passportCode: string;
  workerId: string;
  credentialJwt: string;
  publicJwk: Record<string, unknown>;
  issuer: string;
  status: PassportStatus;
  isSimulatedVerification: boolean;
  issuedAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  revocationReason?: string | null;
}

export interface JobPosting {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  description: string;
  trade: TradeType;
  requiredSkills: string[];
  city: string;
  locality: string;
  latitude: number;
  longitude: number;
  estimatedDuration: string;
  indicativeBudgetMin: number;
  indicativeBudgetMax: number;
  paymentTerms: string;
  safetyNotes: string;
  status: "open" | "in_progress" | "completed" | "cancelled";
  aiGenerated: boolean;
  isSeeded: boolean;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  jobId: string;
  workerId: string;
  status: PipelineStatus;
  matchScore: number;
  matchReasons: string[];
  coverNote: string;
  workerConfirmedComplete: boolean;
  customerConfirmedComplete: boolean;
  phoneConsentGranted: boolean;
  fairAgreementAccepted: boolean;
  appliedAt: string;
  updatedAt: string;
}

export interface VerifiedReview {
  id: string;
  jobId: string;
  applicationId: string;
  workerId: string;
  customerId: string;
  customerName: string;
  rating: number;
  qualityScore: number;
  punctualityScore: number;
  behaviorScore: number;
  comment: string;
  isVerifiedHire: boolean;
  flaggedSuspicious: boolean;
  createdAt: string;
}

export interface FraudAlert {
  id: string;
  targetType: "worker" | "portfolio" | "review" | "job";
  targetId: string;
  workerId?: string;
  severity: "low" | "medium" | "high";
  alertType: string;
  signalSummary: string;
  metadata: Record<string, unknown>;
  status: "open" | "reviewed" | "dismissed" | "action_taken";
  createdAt: string;
}

export interface AppNotification {
  id: string;
  profileId: string;
  title: string;
  message: string;
  category: "pipeline" | "trust" | "passport" | "system";
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface PlatformMetrics {
  seeded: {
    workersOnboarded: number;
    jobsPosted: number;
    completedJobs: number;
    successfulHires: number;
    verifiedPortfolios: number;
    voiceCreatedProfiles: number;
    avgOnboardingSeconds: number;
    avgResponseRate: number;
    estimatedMonthlyUpliftInr: number;
  };
  live: {
    workersOnboarded: number;
    jobsPosted: number;
    completedJobs: number;
    successfulHires: number;
    verifiedPortfolios: number;
    voiceCreatedProfiles: number;
    avgOnboardingSeconds: number;
    avgResponseRate: number;
    estimatedMonthlyUpliftInr: number;
  };
}

export interface MatchExplanation {
  worker: WorkerProfile;
  matchPercentage: number;
  distanceKm: number;
  reasons: string[];
  relevantPortfolio: PortfolioItem[];
  source: "gemini-hybrid" | "sql-weighted-fallback";
}
