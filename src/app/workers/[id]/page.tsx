"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Briefcase,
  CheckCircle2,
  MapPin,
  QrCode,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { TrustScoreCard } from "@/components/TrustScoreCard";
import { ResumePdfButton } from "@/components/ResumePdfButton";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import type {
  JobPosting,
  PortfolioItem,
  VerifiedReview,
  WorkerProfile,
} from "@/types/domain";

export default function WorkerProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { language, toast } = useApp();

  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviews, setReviews] = useState<VerifiedReview[]>([]);
  const [openJobs, setOpenJobs] = useState<JobPosting[]>([]);
  const [selectedJobId, setSelectedJobId] = useState("job_01");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`/api/workers/${params.id}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/jobs?status=open").then((r) => (r.ok ? r.json() : { jobs: [] })),
    ])
      .then(([wData, jData]) => {
        if (wData) {
          setWorker(wData.worker);
          setPortfolio(wData.portfolio || []);
          setReviews(wData.reviews || []);
        }
        const jobs = jData.jobs || [];
        setOpenJobs(jobs);
        if (jobs[0]) setSelectedJobId(jobs[0].id);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  const handleShortlistOrHire = async (initialStatus: "shortlisted" | "hired") => {
    if (!worker) return;
    const res = await fetch("/api/pipeline", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId: selectedJobId,
        workerId: worker.id,
        initialStatus,
        coverNote: `${initialStatus === "hired" ? "Direct hire" : "Shortlisted"} from Worker Profile`,
      }),
    });
    if (res.ok) {
      toast({
        title: initialStatus === "hired" ? "Worker Hired!" : "Worker Shortlisted",
        description: `${worker.fullName} moved to ${initialStatus} in the hiring pipeline.`,
        variant: "success",
      });
      router.push("/pipeline");
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
        <div className="h-44 rounded-3xl bg-muted animate-pulse" />
        <div className="h-80 rounded-3xl bg-muted animate-pulse" />
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Worker Profile Not Found</h1>
        <Link href="/discover" className="inline-flex rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-bold">
          Back to Worker Discovery
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Profile Banner */}
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <img
              src={worker.avatarUrl}
              alt={worker.fullName}
              className="h-20 w-20 rounded-2xl border border-border object-cover shrink-0"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold">{worker.fullName}</h1>
                <span className="rounded-full bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-200 px-3 py-0.5 text-xs font-bold">
                  {worker.trade}
                </span>
                {worker.simulatedEkycVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-semibold">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Simulated eKYC Verified
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {worker.locality}, {worker.city}
                </span>
                <span>• {worker.experienceYears} years experience</span>
                <span>• Indicative ₹{worker.dailyRateInr}/day ({worker.preferredWorkType || "daily"})</span>
                <span className="inline-flex items-center gap-1 font-semibold text-saffron-600">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {worker.ratingAvg.toFixed(1)} ({worker.ratingCount} verified reviews)
                </span>
              </div>

              <p className="text-sm text-foreground/90 pt-1 max-w-2xl">{worker.bio}</p>

              <div className="flex flex-wrap gap-1.5 pt-2">
                {worker.skills.map((sk) => (
                  <span key={sk} className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium">
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 shrink-0 min-w-[230px]">
            <Link
              href={`/verify/${worker.passportCode}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary bg-primary/10 text-primary px-4 py-2.5 text-sm font-bold"
            >
              <QrCode className="h-4 w-4" />
              Verify Work Passport
            </Link>
            <ResumePdfButton worker={worker} portfolio={portfolio} reviews={reviews} language={language} />
          </div>
        </div>

        {/* Hire / Shortlist Bar */}
        {openJobs.length > 0 && (
          <div className="mt-6 pt-5 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <Briefcase className="h-4 w-4 text-primary shrink-0" />
              <select
                aria-label="Select job to hire for"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="flex-1 h-10 rounded-xl border border-input bg-background px-3 text-xs sm:text-sm"
              >
                {openJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} ({j.locality})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleShortlistOrHire("shortlisted")}
                className="h-10 px-4 rounded-xl border border-border bg-background text-xs font-bold hover:bg-muted"
              >
                Shortlist
              </button>
              <button
                type="button"
                onClick={() => handleShortlistOrHire("hired")}
                className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
              >
                Hire for Job
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Trust Score + Portfolio & Reviews */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <TrustScoreCard trustScore={worker.trustScore} breakdown={worker.trustBreakdown} />
        </div>

        <div className="lg:col-span-7 space-y-6">
          {/* Verified Portfolio */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg">Verified Work Portfolio ({portfolio.length})</h2>
              <Link href="/worker/portfolio" className="text-xs font-semibold text-primary hover:underline">
                + Upload Evidence
              </Link>
            </div>
            {portfolio.length === 0 ? (
              <p className="text-sm text-muted-foreground">No portfolio photos uploaded yet.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {portfolio.map((item) => (
                  <div key={item.id} className="rounded-xl border border-border overflow-hidden bg-background">
                    {item.beforeImageUrl ? (
                      <div className="p-2 pb-0">
                        <BeforeAfterSlider
                          beforeUrl={item.beforeImageUrl}
                          afterUrl={item.imageUrl}
                          title={item.title}
                        />
                      </div>
                    ) : (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-36 w-full object-cover"
                      />
                    )}
                    {item.videoUrl && (
                      <div className="px-3 pt-2">
                        <video src={item.videoUrl} controls className="w-full rounded-lg max-h-36 bg-black" />
                      </div>
                    )}
                    <div className="p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs truncate">{item.title}</span>
                        {item.humanConfirmed && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-2">{item.description}</p>
                      <div className="flex flex-wrap gap-1">
                        {item.detectedSkills.slice(0, 3).map((sk) => (
                          <span key={sk} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Verified Reviews */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <h2 className="font-bold text-lg">Verified Customer Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">No verified reviews yet.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div key={rev.id} className="rounded-xl border border-border p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">{rev.customerName}</span>
                      <span className="inline-flex items-center gap-1 font-bold text-saffron-600">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {rev.rating}/5 • Verified Hire
                      </span>
                    </div>
                    <p className="text-sm text-foreground/90">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
