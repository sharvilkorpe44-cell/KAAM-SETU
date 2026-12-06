"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileText,
  Phone,
  ShieldCheck,
  Star,
  Zap,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { FairEmploymentBrief } from "@/lib/ai/fair-employment";
import type {
  JobApplication,
  JobPosting,
  PipelineStatus,
  VerifiedReview,
  WorkerProfile,
} from "@/types/domain";

interface JoinedApp extends JobApplication {
  job: JobPosting | null;
  worker: WorkerProfile | null;
  review: VerifiedReview | null;
}

const STAGES: { status: PipelineStatus; label: string }[] = [
  { status: "applied", label: "Applied" },
  { status: "shortlisted", label: "Shortlisted" },
  { status: "hired", label: "Hired" },
  { status: "in_progress", label: "In Progress" },
  { status: "completed", label: "Completed" },
  { status: "reviewed", label: "Reviewed" },
];

export default function PipelinePage() {
  const { language, persona, toast } = useApp();
  const [apps, setApps] = useState<JoinedApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [fairBrief, setFairBrief] = useState<FairEmploymentBrief | null>(null);
  const [reviewingApp, setReviewingApp] = useState<JoinedApp | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState(
    "Work completed cleanly on time with transparent pricing."
  );

  const loadPipeline = useCallback(async () => {
    try {
      const res = await fetch("/api/pipeline");
      if (res.ok) {
        const data = await res.json();
        setApps(data.applications || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPipeline();
    // Supabase Realtime subscription when configured + polling fallback
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      ?.channel("kaam-setu-pipeline")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "job_applications" },
        () => {
          loadPipeline();
        }
      )
      .subscribe();

    const timer = setInterval(loadPipeline, 12000);
    return () => {
      clearInterval(timer);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [loadPipeline]);

  const handleTransition = async (applicationId: string, nextStatus: PipelineStatus) => {
    const res = await fetch("/api/pipeline", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId,
        nextStatus,
        actorRole: persona.role,
        fairAgreementAccepted: nextStatus === "hired" ? true : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Transition Blocked", description: data.error, variant: "error" });
      return;
    }
    toast({
      title: `Moved to ${nextStatus.replace("_", " ").toUpperCase()}`,
      description:
        nextStatus === "completed"
          ? "Worker Trust Score & Work Passport updated!"
          : nextStatus === "hired"
          ? "Phone contact unlocked with consent & Fair Employment summary active."
          : undefined,
      variant: "success",
    });
    await loadPipeline();
  };

  const handleViewFairBrief = async (jobId: string) => {
    const res = await fetch("/api/ai/fair-agreement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, language }),
    });
    if (res.ok) {
      const data = await res.json();
      setFairBrief(data.brief);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingApp) return;
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId: reviewingApp.id,
        customerId: reviewingApp.job?.customerId || "cust_01",
        customerName: reviewingApp.job?.customerName || "Ananya Deshmukh",
        rating,
        qualityScore: rating,
        punctualityScore: rating,
        behaviorScore: rating,
        comment,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Review Error", description: data.error, variant: "error" });
      return;
    }
    toast({
      title: "Verified Review Published!",
      description: `Worker Trust Score updated to ${data.worker?.trustScore ?? ""}/100`,
      variant: "success",
    });
    setReviewingApp(null);
    await loadPipeline();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
            <Zap className="h-3.5 w-3.5" />
            Real-Time Employment Pipeline
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Applied → Shortlisted → Hired → In Progress → Completed → Reviewed
          </h1>
          <p className="text-sm text-muted-foreground">
            Phone numbers stay masked until hiring consent. Verified reviews unlock strictly after completion.
          </p>
        </div>
        <Link
          href="/jobs/new"
          className="inline-flex items-center justify-center rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-bold self-start"
        >
          + Post New Job
        </Link>
      </div>

      {/* Stage Legend */}
      <div className="flex flex-wrap gap-2">
        {STAGES.map((st, idx) => {
          const count = apps.filter((a) => a.status === st.status).length;
          return (
            <div
              key={st.status}
              className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            >
              <span className="text-muted-foreground">{idx + 1}.</span>
              <span>{st.label}</span>
              <span className="rounded-full bg-primary/15 text-primary px-1.5 py-0.5 text-[10px] font-bold">
                {count}
              </span>
            </div>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl bg-muted animate-pulse" />
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <div
              key={app.id}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-primary text-primary-foreground px-3 py-0.5 text-xs font-bold uppercase">
                      {app.status.replace("_", " ")}
                    </span>
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                      {app.matchScore}% Match
                    </span>
                    {app.job && (
                      <Link href={`/jobs/${app.job.id}`} className="font-bold text-base hover:underline">
                        {app.job.title}
                      </Link>
                    )}
                  </div>

                  {app.worker && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1">
                      <Link
                        href={`/workers/${app.worker.id}`}
                        className="font-bold text-foreground hover:text-primary hover:underline"
                      >
                        {app.worker.fullName} ({app.worker.trade})
                      </Link>
                      <span>• Trust {app.worker.trustScore}/100</span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {app.worker.phoneMasked}
                      </span>
                    </div>
                  )}

                  {app.coverNote && (
                    <p className="text-xs text-muted-foreground italic">&ldquo;{app.coverNote}&rdquo;</p>
                  )}
                </div>

                {/* Action Buttons by Pipeline Stage */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {app.job && (
                    <button
                      type="button"
                      onClick={() => handleViewFairBrief(app.job!.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                    >
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      Fair Agreement
                    </button>
                  )}

                  {app.status === "applied" && (
                    <button
                      type="button"
                      onClick={() => handleTransition(app.id, "shortlisted")}
                      className="rounded-xl bg-teal-700 text-white px-3.5 py-2 text-xs font-bold"
                    >
                      Shortlist
                    </button>
                  )}
                  {(app.status === "applied" || app.status === "shortlisted") && (
                    <button
                      type="button"
                      onClick={() => handleTransition(app.id, "hired")}
                      className="rounded-xl bg-primary text-primary-foreground px-3.5 py-2 text-xs font-bold"
                    >
                      Confirm Hire
                    </button>
                  )}
                  {app.status === "hired" && (
                    <button
                      type="button"
                      onClick={() => handleTransition(app.id, "in_progress")}
                      className="rounded-xl bg-saffron-500 text-white px-3.5 py-2 text-xs font-bold"
                    >
                      Start Work
                    </button>
                  )}
                  {(app.status === "hired" || app.status === "in_progress") && (
                    <button
                      type="button"
                      onClick={() => handleTransition(app.id, "completed")}
                      className="rounded-xl bg-emerald-600 text-white px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Completed
                    </button>
                  )}
                  {app.status === "completed" && !app.review && (
                    <button
                      type="button"
                      onClick={() => setReviewingApp(app)}
                      className="rounded-xl bg-secondary text-secondary-foreground px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Star className="h-3.5 w-3.5" />
                      Submit Verified Review
                    </button>
                  )}
                  {app.review && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 text-emerald-800 px-3 py-1.5 text-xs font-bold">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Reviewed ({app.review.rating}/5★)
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Fair Employment Assistant Dialog */}
      {fairBrief && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-3xl bg-card border border-border p-6 shadow-2xl space-y-3 text-sm">
            <h2 className="text-lg font-bold text-primary">{fairBrief.headline}</h2>
            <div className="space-y-2 text-xs leading-relaxed">
              <p><strong>Responsibilities:</strong> {fairBrief.responsibilities}</p>
              <p><strong>Payment Terms:</strong> {fairBrief.paymentTerms}</p>
              <p><strong>Duration:</strong> {fairBrief.expectedDuration}</p>
              <p><strong>Work Conditions:</strong> {fairBrief.workConditions}</p>
              <p><strong>Safety:</strong> {fairBrief.safetyRequirements}</p>
              <p><strong>Dispute Resolution:</strong> {fairBrief.disputeResolution}</p>
            </div>
            <div className="rounded-xl bg-accent p-3 text-xs font-medium">
              {fairBrief.workerRightsReminder}
            </div>
            <button
              type="button"
              onClick={() => setFairBrief(null)}
              className="w-full h-10 rounded-xl bg-primary text-primary-foreground font-bold text-xs"
            >
              Close Summary
            </button>
          </div>
        </div>
      )}

      {/* Verified Review Modal */}
      {reviewingApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitReview}
            className="max-w-md w-full rounded-3xl bg-card border border-border p-6 shadow-2xl space-y-4"
          >
            <h2 className="text-lg font-bold">
              Submit Verified Hire Review for {reviewingApp.worker?.fullName}
            </h2>
            <label className="block space-y-1 text-sm">
              <span className="font-semibold">Overall Rating (1 to 5 Stars)</span>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full h-10 rounded-xl border border-input bg-background px-3"
              >
                <option value={5}>5 ★ — Excellent</option>
                <option value={4}>4 ★ — Good</option>
                <option value={3}>3 ★ — Satisfactory</option>
                <option value={2}>2 ★ — Needs Improvement</option>
                <option value={1}>1 ★ — Poor</option>
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-semibold">Review Comment</span>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-xl border border-input bg-background p-3 text-sm"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReviewingApp(null)}
                className="flex-1 h-10 rounded-xl border border-border text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 h-10 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
              >
                Publish &amp; Update Trust Score
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
