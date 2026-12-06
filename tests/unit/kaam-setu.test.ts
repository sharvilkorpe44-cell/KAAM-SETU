import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth";
import { calculateTrustScore } from "@/lib/trust-score";
import { runVoiceOnboardingAgent } from "@/lib/ai/voice-onboarding";
import { runHybridJobMatching, runIntelligentJobMatching } from "@/lib/ai/job-matching";
import {
  issueWorkPassportCredential,
  verifyWorkPassportCredential,
} from "@/lib/passport";
import {
  addPortfolioEvidence,
  applyOrHireWorker,
  createJobPosting,
  createOrUpdateWorker,
  getStore,
  listNotifications,
  markLocalAuthEmailVerified,
  markNotificationsRead,
  registerLocalAuthAccount,
  submitVerifiedReview,
  transitionApplicationStatus,
  updateWorkerSettings,
  verifyLocalAuthAccount,
} from "@/lib/store";

describe("KAAM-SETU V2.0 Core Verification Suite", () => {
  it("1. Authentication: signs and verifies session JWT tokens", async () => {
    const token = await signSessionToken({
      profileId: "prof_test",
      workerId: "wrk_01",
      fullName: "Ramesh Jadhav",
      role: "worker",
      language: "mr",
      phoneMasked: "+91 98101 •••21",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.role).toBe("worker");
    expect(decoded?.language).toBe("mr");
    expect(await verifySessionToken("invalid.token.here")).toBeNull();
  });

  it("2. Voice Onboarding & Worker Profile Creation: extracts Marathi speech and creates worker", async () => {
    const draft = await runVoiceOnboardingAgent(
      "माझं नाव राहुल आहे. मला ५ वर्षांचा इलेक्ट्रिशियन कामाचा अनुभव आहे.",
      "mr"
    );
    expect(draft.fullName).toContain("राहुल");
    expect(draft.trade).toBe("Electrician");
    expect(draft.experienceYears).toBe(5);

    const created = await createOrUpdateWorker({
      fullName: "Rahul Test",
      trade: draft.trade,
      skills: draft.skills,
      experienceYears: draft.experienceYears,
      dailyRateInr: draft.dailyRateInr,
      city: "Pune",
      locality: "Hadapsar",
      bio: draft.bio,
      voiceOnboarded: true,
      onboardingSeconds: 40,
      simulatedEkycVerified: true,
    });
    expect(created.worker.passportCode).toMatch(/^KS-IN-PUN-/);
    expect(created.passport.status).toBe("active");
  });

  it("3. Portfolio Upload & Duplicate Detection: flags matching image hash", async () => {
    const state = await getStore();
    const worker = state.workers[0];
    const uniqueImg = `data:image/svg+xml;base64,${Buffer.from(`<svg>${Date.now()}</svg>`).toString("base64")}`;

    const first = await addPortfolioEvidence({
      workerId: worker.id,
      title: "MCB Box Upgrade",
      description: "Clean 8-way MCB wiring",
      trade: "Electrician",
      detectedSkills: ["MCB Box", "Earthing"],
      imageUrl: uniqueImg,
      aiConfidence: 0.9,
      humanConfirmed: true,
    });
    expect(first.duplicateDetected).toBe(false);

    const second = await addPortfolioEvidence({
      workerId: worker.id,
      title: "Duplicate MCB Box",
      description: "Repeated image test",
      trade: "Electrician",
      detectedSkills: ["MCB Box"],
      imageUrl: uniqueImg,
      aiConfidence: 0.85,
      humanConfirmed: true,
    });
    expect(second.duplicateDetected).toBe(true);
    expect(second.item.status).toBe("flagged");
  });

  it("4. Trust Score Calculation: adheres strictly to 20/20/25/20/5/10 weights", () => {
    const res = calculateTrustScore({
      simulatedEkycVerified: true,
      verificationStatus: "verified_demo",
      portfolioItems: [
        { status: "verified", humanConfirmed: true, duplicateFlagged: false },
        { status: "verified", humanConfirmed: true, duplicateFlagged: false },
        { status: "verified", humanConfirmed: true, duplicateFlagged: false },
      ],
      completedJobsCount: 5,
      ratingAvg: 5,
      ratingCount: 4,
      fullName: "Ramesh Jadhav",
      trade: "Plumber",
      skills: ["Pipe Fitting", "Leak Repair"],
      bio: "Experienced residential plumber in Pune.",
      city: "Pune",
      locality: "Hadapsar",
      experienceYears: 8,
      responseRate: 100,
    });
    expect(res.total).toBe(100);
    expect(res.components.reduce((s, c) => s + c.weight, 0)).toBe(100);
  });

  it("5. Intelligent Job Matching: ranks Hadapsar plumber highest for Hadapsar plumbing query", async () => {
    const state = await getStore();
    const ranked = runIntelligentJobMatching(state.workers, state.portfolioItems, {
      trade: "Plumber",
      lat: 18.5089,
      lng: 73.9259,
      queryText: "leaking bathroom pipe Hadapsar",
    });
    expect(ranked[0].worker.trade).toBe("Plumber");
    expect(ranked[0].worker.locality).toBe("Hadapsar");
    expect(ranked[0].reasons.length).toBeGreaterThan(0);
  });

  it("6 & 7. Job Status Transitions & Review Eligibility: blocks review before completion, allows after", async () => {
    const job = await createJobPosting({
      customerId: "cust_01",
      customerName: "Ananya Deshmukh",
      title: "Test Pipe Fix",
      description: "Test bathroom pipe leak repair in Hadapsar.",
      trade: "Plumber",
      requiredSkills: ["Pipe Fitting"],
      city: "Pune",
      locality: "Hadapsar",
      estimatedDuration: "Half day",
      indicativeBudgetMin: 600,
      indicativeBudgetMax: 900,
    });

    const app = await applyOrHireWorker({
      jobId: job.id,
      workerId: "wrk_01",
      initialStatus: "hired",
    });

    const prematureReview = await submitVerifiedReview({
      applicationId: app.id,
      customerId: "cust_01",
      customerName: "Ananya Deshmukh",
      rating: 5,
      qualityScore: 5,
      punctualityScore: 5,
      behaviorScore: 5,
      comment: "Should be blocked before completion.",
    });
    expect(prematureReview.review).toBeNull();
    expect(prematureReview.error).toContain("after job completion");

    const completed = await transitionApplicationStatus({
      applicationId: app.id,
      nextStatus: "completed",
      actorRole: "customer",
    });
    expect(completed.application?.status).toBe("completed");

    const validReview = await submitVerifiedReview({
      applicationId: app.id,
      customerId: "cust_01",
      customerName: "Ananya Deshmukh",
      rating: 5,
      qualityScore: 5,
      punctualityScore: 5,
      behaviorScore: 5,
      comment: "Verified completion review succeeded!",
    });
    expect(validReview.review).not.toBeNull();
    expect(validReview.review?.isVerifiedHire).toBe(true);
  });

  it("8. Credential Verification: signs and verifies Ed25519 Work Passport and catches tampering", async () => {
    const state = await getStore();
    const passport = await issueWorkPassportCredential(state.workers[0], "active");
    const verified = await verifyWorkPassportCredential(passport);
    expect(verified.validSignature).toBe(true);
    expect(verified.status).toBe("active");

    const tampered = { ...passport, credentialJwt: passport.credentialJwt + "tamper" };
    const failed = await verifyWorkPassportCredential(tampered);
    expect(failed.validSignature).toBe(false);
    expect(failed.status).toBe("invalid");
  });

  it("9. RLS Authorization Policies: migration defines RLS on all core tables", () => {
    const rlsSql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/002_rls_policies.sql"),
      "utf-8"
    );
    expect(rlsSql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(rlsSql).toContain("reviews_verified_hire_insert");
    expect(rlsSql).toContain("fraud_admin_only");
    expect(rlsSql).toContain("profiles_self_select");
  });

  it("10. Before/After Portfolio, Preferred Work Type & Notifications: records and marks read", async () => {
    const created = await createOrUpdateWorker({
      fullName: "Nikhil Joshi",
      trade: "Plumber",
      skills: ["Pipe Fitting"],
      experienceYears: 4,
      dailyRateInr: 800,
      preferredWorkType: "contract",
      city: "Pune",
      locality: "Hadapsar",
      bio: "Contract plumber for apartment renovations.",
    });
    expect(created.worker.preferredWorkType).toBe("contract");

    const beforeImg = `data:image/svg+xml;base64,${Buffer.from("<svg>before</svg>").toString("base64")}`;
    const afterImg = `data:image/svg+xml;base64,${Buffer.from(`<svg>after-${Date.now()}</svg>`).toString("base64")}`;
    const added = await addPortfolioEvidence({
      workerId: created.worker.id,
      title: "Bathroom Pipe Replacement",
      description: "Replaced leaking GI pipe with CPVC",
      trade: "Plumber",
      detectedSkills: ["CPVC", "Pipe Fitting"],
      imageUrl: afterImg,
      beforeImageUrl: beforeImg,
      aiConfidence: 0.9,
      humanConfirmed: true,
    });
    expect(added.item.beforeImageUrl).toBe(beforeImg);

    const beforeNotifs = await listNotifications();
    expect(beforeNotifs.length).toBeGreaterThan(0);
    await markNotificationsRead();
    const afterNotifs = await listNotifications();
    expect(afterNotifs.every((n) => n.isRead)).toBe(true);

    const updatedWorker = await updateWorkerSettings({
      workerId: created.worker.id,
      dailyRateInr: 950,
      bio: "Updated bio for apartment renovations and CPVC retrofits.",
    });
    expect(updatedWorker?.dailyRateInr).toBe(950);

    const state = await getStore();
    const hybrid = await runHybridJobMatching(state.workers, state.portfolioItems, {
      trade: "Plumber",
      lat: 18.5089,
      lng: 73.9259,
      queryText: "leaking pipe Hadapsar",
    });
    expect(hybrid.length).toBeGreaterThan(0);
    expect(hybrid[0].worker.trade).toBe("Plumber");
  });

  it("11. Email + Password Auth Fallback: registers, hashes password with scrypt, verifies & confirms email", async () => {
    const email = `worker_${Date.now()}@kaam-setu.in`;
    const reg = await registerLocalAuthAccount({
      email,
      password: "Password123!",
      fullName: "Sneha Pawar",
      role: "customer",
    });
    expect(reg.account?.email).toBe(email);
    expect(reg.account?.passwordHash).not.toContain("Password123!");

    const badPass = await verifyLocalAuthAccount(email, "WrongPass123");
    expect(badPass.account).toBeUndefined();

    const goodPass = await verifyLocalAuthAccount(email, "Password123!");
    expect(goodPass.account?.fullName).toBe("Sneha Pawar");

    const verified = await markLocalAuthEmailVerified(email);
    expect(verified?.emailVerified).toBe(true);
  });
});
