"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Camera,
  CheckCircle2,
  Download,
  Lock,
  Mic,
  QrCode,
  ShieldCheck,
  Trash2,
  WifiOff,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { TrustScoreCard } from "@/components/TrustScoreCard";
import { ResumePdfButton } from "@/components/ResumePdfButton";
import { cacheOfflineData, enqueueOfflineAction, readOfflineData } from "@/lib/offline-db";
import type {
  JobPosting,
  PortfolioItem,
  VerifiedReview,
  WorkerProfile,
} from "@/types/domain";

export default function WorkerDashboardPage() {
  const { persona, isOnline, toast, switchPersona } = useApp();
  const activeWorkerId = persona.workerId || "wrk_01";

  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviews, setReviews] = useState<VerifiedReview[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, jRes] = await Promise.all([
        fetch(`/api/workers/${activeWorkerId}`),
        fetch("/api/jobs?status=open"),
      ]);
      if (wRes.ok) {
        const wData = await wRes.json();
        setWorker(wData.worker);
        setPortfolio(wData.portfolio || []);
        setReviews(wData.reviews || []);
        await cacheOfflineData(`worker_${activeWorkerId}`, wData);
      }
      if (jRes.ok) {
        const jData = await jRes.json();
        setJobs(jData.jobs || []);
        await cacheOfflineData("open_jobs", jData.jobs || []);
      }
    } catch {
      const cachedWorker = await readOfflineData<{
        worker: WorkerProfile;
        portfolio: PortfolioItem[];
        reviews: VerifiedReview[];
      }>(`worker_${activeWorkerId}`);
      const cachedJobs = await readOfflineData<JobPosting[]>("open_jobs");
      if (cachedWorker) {
        setWorker(cachedWorker.worker);
        setPortfolio(cachedWorker.portfolio || []);
        setReviews(cachedWorker.reviews || []);
      }
      if (cachedJobs) setJobs(cachedJobs);
    } finally {
      setLoading(false);
    }
  }, [activeWorkerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleAvailability = async (availability: WorkerProfile["availability"]) => {
    if (!worker) return;
    const res = await fetch(`/api/workers/${worker.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ availability }),
    });
    if (res.ok) {
      const data = await res.json();
      setWorker(data.worker);
      toast({ title: `Status set to ${availability}`, variant: "success" });
    }
  };

  const handleSimulatedEkyc = async () => {
    if (!worker) return;
    const res = await fetch(`/api/workers/${worker.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ simulatedEkycVerified: !worker.simulatedEkycVerified }),
    });
    if (res.ok) {
      const data = await res.json();
      setWorker(data.worker);
      toast({
        title: data.worker.simulatedEkycVerified
          ? "Simulated eKYC Verified (+Trust Score)"
          : "Simulated eKYC Reset to Pending",
        variant: "success",
      });
    }
  };

  const handleTogglePrivacy = async (key: keyof WorkerProfile["privacySettings"]) => {
    if (!worker) return;
    const next = !worker.privacySettings[key];
    const res = await fetch(`/api/workers/${worker.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ privacySettings: { [key]: next } }),
    });
    if (res.ok) {
      const data = await res.json();
      setWorker(data.worker);
      toast({ title: "Privacy control updated", variant: "success" });
    }
  };

  const handleOneTapApply = async (job: JobPosting) => {
    if (!worker) return;
    const payload = {
      jobId: job.id,
      workerId: worker.id,
      coverNote: `One-tap Worker Mode application from ${worker.fullName} (${worker.locality}).`,
    };
    if (!isOnline) {
      await enqueueOfflineAction({
        type: "apply_job",
        endpoint: "/api/pipeline",
        payload,
      });
      toast({
        title: "Queued Offline",
        description: "Application saved in IndexedDB and will sync automatically when internet returns.",
      });
      return;
    }
    const res = await fetch("/api/pipeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast({
        title: "Applied to Job!",
        description: `Sent to ${job.customerName} for ${job.title}`,
        variant: "success",
      });
    }
  };

  const handleDeleteAccount = async () => {
    if (!worker) return;
    const res = await fetch(`/api/workers/${worker.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Notice", description: data.error });
      return;
    }
    toast({ title: "Account deleted", description: "Switched back to default demo worker.", variant: "success" });
    await switchPersona("worker", "wrk_01");
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="h-32 rounded-3xl bg-muted animate-pulse" />
        <div className="grid md:grid-cols-2 gap-6">
          <div className="h-72 rounded-3xl bg-muted animate-pulse" />
          <div className="h-72 rounded-3xl bg-muted animate-pulse" />
        </div>
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Worker Profile Not Loaded</h1>
        <Link href="/register" className="inline-flex rounded-xl bg-primary text-primary-foreground px-5 py-3 text-sm font-bold">
          Create Worker Profile
        </Link>
      </div>
    );
  }

  const estimatedEarnings = worker.completedJobsCount * worker.dailyRateInr;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Worker Header */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-900 to-teal-800 text-white p-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <img
              src={worker.avatarUrl}
              alt={worker.fullName}
              className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl border-2 border-white/30 object-cover"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold">{worker.fullName}</h1>
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-xs font-mono font-semibold">
                  {worker.passportCode}
                </span>
              </div>
              <p className="text-sm text-teal-100 mt-0.5">
                {worker.trade} • {worker.experienceYears} yrs exp • {worker.locality}, {worker.city}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {(["available", "busy", "offline"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => handleToggleAvailability(status)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize transition-colors ${
                      worker.availability === status
                        ? "bg-saffron-500 text-white shadow"
                        : "bg-white/10 text-teal-100 hover:bg-white/20"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Large Touch-Friendly Worker Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Link
              href="/worker/voice-onboarding"
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 p-3.5 text-xs font-bold text-center"
            >
              <Mic className="h-5 w-5 text-saffron-300" />
              <span>Voice Update</span>
            </Link>
            <Link
              href="/worker/portfolio"
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 p-3.5 text-xs font-bold text-center"
            >
              <Camera className="h-5 w-5 text-saffron-300" />
              <span>Add Photo</span>
            </Link>
            <Link
              href={`/worker/passport?code=${worker.passportCode}`}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/15 hover:bg-white/25 p-3.5 text-xs font-bold text-center"
            >
              <QrCode className="h-5 w-5 text-saffron-300" />
              <span>Work Passport</span>
            </Link>
            <Link
              href="/pipeline"
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-saffron-500 hover:bg-saffron-600 p-3.5 text-xs font-bold text-center"
            >
              <Briefcase className="h-5 w-5" />
              <span>My Pipeline</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Trust Score</div>
          <div className="text-2xl font-extrabold text-primary mt-1">{worker.trustScore} / 100</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Completed Confirmed Jobs</div>
          <div className="text-2xl font-extrabold mt-1">{worker.completedJobsCount}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Estimated Platform Earnings</div>
          <div className="text-2xl font-extrabold text-saffron-600 mt-1">
            ₹{estimatedEarnings.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Verified Portfolio Proofs</div>
          <div className="text-2xl font-extrabold mt-1">{portfolio.length}</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Trust Score & Resume */}
        <div className="lg:col-span-7 space-y-6">
          <TrustScoreCard trustScore={worker.trustScore} breakdown={worker.trustBreakdown} />

          {/* One-Tap Nearby Jobs (works offline via queue!) */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-lg">Nearby Open Jobs — 1-Tap Apply</h2>
                <p className="text-xs text-muted-foreground">
                  Works even on unstable mobile internet (queued offline in IndexedDB).
                </p>
              </div>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <WifiOff className="h-4 w-4" /> Offline Queue Ready
                </span>
              )}
            </div>

            <div className="space-y-3">
              {jobs.slice(0, 4).map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm">{job.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {job.trade} • {job.locality}, {job.city} • Indicative ₹{job.indicativeBudgetMin}–₹{job.indicativeBudgetMax}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/jobs/${job.id}`}
                      className="rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleOneTapApply(job)}
                      className="rounded-xl bg-primary text-primary-foreground px-4 py-2 text-xs font-bold"
                    >
                      1-Tap Apply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Simulated eKYC, Resume PDF, Privacy & Data Controls */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                Identity Verification (Demo)
              </h2>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  worker.simulatedEkycVerified
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {worker.simulatedEkycVerified ? "Verified (Simulated)" : "Pending"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Demo simulation only — no Aadhaar numbers or government documents are stored.
            </p>
            <button
              type="button"
              onClick={handleSimulatedEkyc}
              className="w-full h-11 rounded-xl border border-primary bg-primary/10 text-primary font-bold text-xs inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {worker.simulatedEkycVerified
                ? "Reset Simulated eKYC (Test Pending State)"
                : "Complete Simulated eKYC (+Trust Score)"}
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h2 className="font-bold text-base">AI Work Resume (PDF Export)</h2>
            <p className="text-xs text-muted-foreground">
              Generate a portable resume combining your verified jobs, skills, and portfolio proof.
            </p>
            <ResumePdfButton worker={worker} portfolio={portfolio} reviews={reviews} />
          </div>

          {/* Privacy & Data Rights */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3.5">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              Worker Privacy &amp; Data Controls
            </h2>
            {(
              [
                { key: "publicPassport", label: "Publicly verifiable QR Work Passport" },
                { key: "showPhoneAfterHire", label: "Share phone number only after hire consent" },
                { key: "showExactLocation", label: "Share exact live GPS location (off = neighborhood only)" },
              ] as const
            ).map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-3 text-xs cursor-pointer">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={worker.privacySettings[item.key]}
                  onChange={() => handleTogglePrivacy(item.key)}
                  className="h-4 w-4 rounded"
                />
              </label>
            ))}

            <div className="pt-3 border-t border-border flex flex-wrap gap-2">
              <a
                href={`/api/workers/${worker.id}/export`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Export My Data (JSON)
              </a>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 text-red-600 px-3 py-2 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
