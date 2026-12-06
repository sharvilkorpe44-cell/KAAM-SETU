import type {
  PortfolioItem,
  TrustComponentBreakdown,
  TrustScoreResult,
  WorkerProfile,
} from "@/types/domain";

export interface TrustScoreInput {
  simulatedEkycVerified: boolean;
  verificationStatus: WorkerProfile["verificationStatus"];
  portfolioItems: Pick<PortfolioItem, "status" | "humanConfirmed" | "duplicateFlagged">[];
  completedJobsCount: number;
  ratingAvg: number;
  ratingCount: number;
  fullName: string;
  trade: string;
  skills: string[];
  bio: string;
  city: string;
  locality: string;
  experienceYears: number;
  responseRate: number;
}

export function calculateTrustScore(input: TrustScoreInput): TrustScoreResult {
  const now = new Date().toISOString();

  // 1. Identity verification (weight 20)
  let identityScore = 4; // baseline registration
  let identityExplanation =
    "Basic account registered. Complete simulated eKYC demo check to unlock full 20/20.";
  if (input.simulatedEkycVerified || input.verificationStatus === "verified_demo") {
    identityScore = 20;
    identityExplanation =
      "Identity verified via KAAM-SETU simulated eKYC flow (demo credential, not government Aadhaar).";
  } else if (input.verificationStatus === "pending") {
    identityScore = 10;
    identityExplanation = "Identity verification queued for admin review (10/20).";
  } else if (input.verificationStatus === "flagged") {
    identityScore = 5;
    identityExplanation =
      "Profile has an open verification review signal; jobs remain accessible while reviewed.";
  }

  // 2. Portfolio authenticity (weight 20)
  const verifiedPortfolio = input.portfolioItems.filter(
    (p) => p.status === "verified" && p.humanConfirmed && !p.duplicateFlagged
  );
  const unconfirmedPortfolio = input.portfolioItems.filter(
    (p) => p.status !== "flagged" && !p.duplicateFlagged
  );
  let portfolioScore = Math.min(20, verifiedPortfolio.length * 7 + (unconfirmedPortfolio.length > verifiedPortfolio.length ? 4 : 0));
  if (input.portfolioItems.some((p) => p.duplicateFlagged)) {
    portfolioScore = Math.max(0, portfolioScore - 5);
  }
  const portfolioExplanation =
    verifiedPortfolio.length > 0
      ? `${verifiedPortfolio.length} human-confirmed work photo(s) analyzed for trade relevance and uniqueness.`
      : "Upload and confirm at least 3 real work photos to earn full 20/20 portfolio authenticity.";

  // 3. Completed confirmed jobs (weight 25)
  // 5 points per confirmed completed job, capping at 5 jobs = 25 points
  const completedScore = Math.min(25, Math.max(0, input.completedJobsCount * 5));
  const completedExplanation =
    input.completedJobsCount > 0
      ? `${input.completedJobsCount} dual-confirmed completed job(s) recorded on KAAM-SETU.`
      : "Complete your first confirmed job on KAAM-SETU to build verified work history (5 pts per job, max 25).";

  // 4. Customer ratings (weight 20)
  let ratingScore = 0;
  let ratingExplanation = "No verified customer reviews yet. Complete a job to receive a verified rating.";
  if (input.ratingCount > 0 && input.ratingAvg > 0) {
    // Confidence-weighted so 1 review doesn't instantly max out at 20, 3+ reviews unlock full weight
    const confidenceFactor = Math.min(1, 0.55 + input.ratingCount * 0.15);
    ratingScore = Math.round((input.ratingAvg / 5) * 20 * confidenceFactor);
    ratingExplanation = `Average ${input.ratingAvg.toFixed(1)}/5.0 across ${input.ratingCount} verified hire review(s).`;
  }

  // 5. Profile completeness (weight 5)
  const checks = [
    Boolean(input.fullName.trim()),
    Boolean(input.trade.trim()),
    input.skills.length >= 2,
    input.bio.trim().length >= 20,
    Boolean(input.city && input.locality) && input.experienceYears > 0,
  ];
  const completenessScore = checks.filter(Boolean).length;
  const completenessExplanation = `${completenessScore}/5 core profile fields completed (name, trade, 2+ skills, bio, location & experience).`;

  // 6. Response rate (weight 10)
  const clampedResponse = Math.min(100, Math.max(0, input.responseRate));
  const responseScore = Math.round((clampedResponse / 100) * 10);
  const responseExplanation = `${clampedResponse}% timely response rate on customer job inquiries.`;

  const components: TrustComponentBreakdown[] = [
    {
      key: "identity_verification",
      label: "Identity Verification",
      weight: 20,
      score: identityScore,
      explanation: identityExplanation,
    },
    {
      key: "portfolio_authenticity",
      label: "Portfolio Authenticity",
      weight: 20,
      score: portfolioScore,
      explanation: portfolioExplanation,
    },
    {
      key: "completed_jobs",
      label: "Completed Confirmed Jobs",
      weight: 25,
      score: completedScore,
      explanation: completedExplanation,
    },
    {
      key: "customer_ratings",
      label: "Customer Ratings",
      weight: 20,
      score: ratingScore,
      explanation: ratingExplanation,
    },
    {
      key: "profile_completeness",
      label: "Profile Completeness",
      weight: 5,
      score: completenessScore,
      explanation: completenessExplanation,
    },
    {
      key: "response_rate",
      label: "Response Rate",
      weight: 10,
      score: responseScore,
      explanation: responseExplanation,
    },
  ];

  const total = Math.min(
    100,
    components.reduce((sum, c) => sum + c.score, 0)
  );

  const recommendations: string[] = [];
  if (identityScore < 20) {
    recommendations.push("Complete the simulated eKYC check in your Worker Dashboard (+10 to +16 pts).");
  }
  if (portfolioScore < 20) {
    recommendations.push("Add and confirm work evidence photos in your Portfolio Gallery (+7 pts per verified photo).");
  }
  if (completedScore < 25) {
    recommendations.push("Apply to nearby jobs and confirm job completion with customers (+5 pts per confirmed job).");
  }
  if (completenessScore < 5) {
    recommendations.push("Add at least 2 skills and a short work summary to complete your profile.");
  }
  if (recommendations.length === 0) {
    recommendations.push("Excellent trust profile! Keep confirming job completions and responding promptly.");
  }

  return {
    total,
    components,
    recommendations,
    updatedAt: now,
  };
}
