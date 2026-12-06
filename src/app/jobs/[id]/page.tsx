"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, MapPin, ShieldCheck, Star } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { JobPosting, MatchExplanation } from "@/types/domain";

export default function JobDetailAndMatchesPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useApp();

  const [job, setJob] = useState<JobPosting | null>(null);
  const [matches, setMatches] = useState<MatchExplanation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const jRes = await fetch("/api/jobs");
      const jData = await jRes.json();
      const found = (jData.jobs || []).find((j: JobPosting) => j.id === params.id) || null;
      setJob(found);

      if (found) {
        const wRes = await fetch(
          `/api/workers?trade=${encodeURIComponent(found.trade)}&location=${encodeURIComponent(found.locality)}&lat=${found.latitude}&lng=${found.longitude}`
        );
        if (wRes.ok) {
          const wData = await wRes.json();
          setMatches(wData.workers || []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleHireOrShortlist = async (
    workerId: string,
    matchScore: number,
    reasons: string[],
    initialStatus: "shortlisted" | "hired"
  ) => {
    if (!job) return;
    const res = await fetch("/api/pipeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: job.id,
        workerId,
        matchScore,
        matchReasons: reasons,
        initialStatus,
      }),
    });
    if (res.ok) {
      toast({
        title: initialStatus === "hired" ? "Worker Hired!" : "Shortlisted!",
        description: "Opening Hiring Pipeline to track completion & review.",
        variant: "success",
      });
      router.push("/pipeline");
    }
  };

  if (loading) {
    return <div className="max-w-6xl mx-auto px-4 py-10 h-64 rounded-3xl bg-muted animate-pulse" />;
  }

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Job Not Found</h1>
        <Link href="/customer/dashboard" className="inline-flex rounded-xl bg-primary text-primary-foreground px-4 py-2 text-sm font-bold">
          Back to Customer Hub
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-200 px-3 py-1 text-xs font-bold">
            {job.trade} • {job.status.toUpperCase()}
          </span>
          <span className="text-xs font-mono font-semibold text-muted-foreground">
            Indicative ₹{job.indicativeBudgetMin}–₹{job.indicativeBudgetMax} • {job.estimatedDuration}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold">{job.title}</h1>
        <p className="text-sm text-foreground/90">{job.description}</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {job.locality}, {job.city}
          </span>
          <span>• Posted by {job.customerName}</span>
          <span>• Terms: {job.paymentTerms}</span>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">
          Top Explainable AI Matches for This Job ({matches.length})
        </h2>
        <div className="grid md:grid-cols-2 gap-5">
          {matches.slice(0, 6).map((m) => (
            <div key={m.worker.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={m.worker.avatarUrl} alt={m.worker.fullName} className="h-12 w-12 rounded-xl" />
                  <div>
                    <Link href={`/workers/${m.worker.id}`} className="font-bold hover:underline flex items-center gap-1">
                      {m.worker.fullName}
                      {m.worker.simulatedEkycVerified && <ShieldCheck className="h-4 w-4 text-emerald-600" />}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {m.distanceKm} km away • Trust {m.worker.trustScore}/100 •{" "}
                      <span className="text-saffron-600 font-semibold inline-flex items-center gap-0.5">
                        <Star className="h-3 w-3 fill-current" /> {m.worker.ratingAvg.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="rounded-xl bg-teal-100 text-teal-800 px-2.5 py-1 text-xs font-extrabold">
                  {m.matchPercentage}% Match
                </span>
              </div>

              <ul className="space-y-1 text-xs">
                {m.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => handleHireOrShortlist(m.worker.id, m.matchPercentage, m.reasons, "shortlisted")}
                  className="px-3.5 py-2 rounded-xl border border-border text-xs font-bold hover:bg-muted"
                >
                  Shortlist
                </button>
                <button
                  type="button"
                  onClick={() => handleHireOrShortlist(m.worker.id, m.matchPercentage, m.reasons, "hired")}
                  className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                >
                  Hire Worker
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
