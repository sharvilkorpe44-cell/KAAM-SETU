"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Compass, PlusCircle, Sparkles, Star, Users, Zap } from "lucide-react";
import type { JobApplication, JobPosting, WorkerProfile } from "@/types/domain";

interface PipelinePreview extends JobApplication {
  job: JobPosting | null;
  worker: WorkerProfile | null;
}

export default function CustomerDashboardPage() {
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [apps, setApps] = useState<PipelinePreview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/jobs").then((r) => r.json()),
      fetch("/api/pipeline").then((r) => r.json()),
    ])
      .then(([jData, pData]) => {
        setJobs(jData.jobs || []);
        setApps(pData.applications || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const shortlistedOrHired = apps.filter((a) =>
    ["shortlisted", "hired", "in_progress", "completed"].includes(a.status)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Customer Hiring Hub
          </h1>
          <p className="text-sm text-muted-foreground">
            Post jobs using plain English, compare verified workers, and manage your active hiring pipeline.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-bold"
          >
            <Compass className="h-4 w-4 text-primary" />
            Find Workers
          </Link>
          <Link
            href="/jobs/new"
            className="inline-flex items-center gap-2 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-bold"
          >
            <PlusCircle className="h-4 w-4" />
            Post Job with Smart AI
          </Link>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/discover?trade=Plumber&location=Hadapsar" className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition-colors">
          <Compass className="h-6 w-6 text-primary mb-2" />
          <div className="font-bold">Search Plumbers Near Hadapsar</div>
          <p className="text-xs text-muted-foreground mt-1">Explainable AI ranking + map view</p>
        </Link>
        <Link href="/compare" className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition-colors">
          <Users className="h-6 w-6 text-saffron-600 mb-2" />
          <div className="font-bold">Compare Workers Side-by-Side</div>
          <p className="text-xs text-muted-foreground mt-1">Trust Score, rates &amp; verified evidence</p>
        </Link>
        <Link href="/pipeline" className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition-colors">
          <Zap className="h-6 w-6 text-teal-600 mb-2" />
          <div className="font-bold">Hiring Pipeline ({apps.length})</div>
          <p className="text-xs text-muted-foreground mt-1">Shortlist, hire, confirm &amp; review</p>
        </Link>
        <Link href="/assistant" className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 transition-colors">
          <Sparkles className="h-6 w-6 text-saffron-500 mb-2" />
          <div className="font-bold">Smart Job &amp; Fair Wage AI</div>
          <p className="text-xs text-muted-foreground mt-1">Natural language to structured job</p>
        </Link>
      </div>

      {/* Shortlisted & Active Hires */}
      <div className="rounded-3xl border border-border bg-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Users className="h-5 w-5 text-saffron-600" />
            Shortlisted &amp; Active Workers ({shortlistedOrHired.length})
          </h2>
          <Link href="/pipeline" className="text-xs font-bold text-primary hover:underline">
            Manage All in Pipeline →
          </Link>
        </div>

        {loading ? (
          <div className="h-28 rounded-2xl bg-muted animate-pulse" />
        ) : shortlistedOrHired.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No shortlisted or hired workers yet. Discover workers to shortlist them.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shortlistedOrHired.map((app) => (
              <div key={app.id} className="rounded-2xl border border-border p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="rounded-full bg-primary/15 text-primary px-2.5 py-0.5 font-bold uppercase">
                    {app.status.replace("_", " ")}
                  </span>
                  <span className="font-semibold text-saffron-600 inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {app.worker?.ratingAvg.toFixed(1) || "4.8"}
                  </span>
                </div>
                <div className="font-bold text-sm">
                  {app.worker ? (
                    <Link href={`/workers/${app.worker.id}`} className="hover:underline">
                      {app.worker.fullName} ({app.worker.trade})
                    </Link>
                  ) : (
                    app.workerId
                  )}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  Job: {app.job?.title || app.jobId}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Posted Jobs */}
      <div className="rounded-3xl border border-border bg-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" />
            Posted Jobs ({jobs.length})
          </h2>
          <Link href="/jobs/new" className="text-xs font-bold text-primary hover:underline">
            + Create New Job
          </Link>
        </div>

        {loading ? (
          <div className="h-40 rounded-2xl bg-muted animate-pulse" />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {jobs.map((job) => (
              <Link
                key={job.id}
                href={`/jobs/${job.id}`}
                className="rounded-2xl border border-border p-4 hover:border-primary/50 transition-colors space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-200 px-2.5 py-0.5 text-[11px] font-bold">
                    {job.trade}
                  </span>
                  <span className="text-xs font-semibold uppercase text-muted-foreground">
                    {job.status.replace("_", " ")}
                  </span>
                </div>
                <div className="font-bold text-base">{job.title}</div>
                <p className="text-xs text-muted-foreground line-clamp-2">{job.description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                  <span>{job.locality}, {job.city}</span>
                  <span className="font-mono font-semibold">
                    Indicative ₹{job.indicativeBudgetMin}–₹{job.indicativeBudgetMax}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
