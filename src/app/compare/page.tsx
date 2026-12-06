"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Star } from "lucide-react";
import type { WorkerProfile } from "@/types/domain";

function CompareContent() {
  const searchParams = useSearchParams();
  const idsParam = searchParams.get("ids") || "wrk_01,wrk_03,wrk_18";
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ids = idsParam.split(",").filter(Boolean).slice(0, 3);
    Promise.all(
      ids.map((id) =>
        fetch(`/api/workers/${id}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d?.worker || null)
      )
    )
      .then((list) => setWorkers(list.filter(Boolean)))
      .finally(() => setLoading(false));
  }, [idsParam]);

  if (loading) {
    return <div className="max-w-6xl mx-auto px-4 py-10 h-72 bg-muted rounded-3xl animate-pulse" />;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Side-by-Side Worker Comparison
          </h1>
          <p className="text-sm text-muted-foreground">
            Evaluate Trust Score components, verified job history, skills, and indicative daily rates.
          </p>
        </div>
        <Link href="/discover" className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-bold">
          Change Selection
        </Link>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-border bg-muted/50">
            <tr>
              <th className="p-4 font-bold text-muted-foreground w-48">Metric</th>
              {workers.map((w) => (
                <th key={w.id} className="p-4 min-w-[220px]">
                  <div className="flex items-center gap-3">
                    <img src={w.avatarUrl} alt={w.fullName} className="h-10 w-10 rounded-xl" />
                    <div>
                      <Link href={`/workers/${w.id}`} className="font-bold hover:underline">
                        {w.fullName}
                      </Link>
                      <div className="text-xs font-medium text-primary">{w.trade}</div>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs sm:text-sm">
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Trust Score</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4 font-extrabold text-primary text-base">
                  {w.trustScore} / 100
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Locality</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4">{w.locality}, {w.city}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Experience</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4">{w.experienceYears} years</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Customer Rating</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4">
                  <span className="inline-flex items-center gap-1 font-bold text-saffron-600">
                    <Star className="h-4 w-4 fill-current" />
                    {w.ratingAvg.toFixed(1)} ({w.ratingCount} reviews)
                  </span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Completed Confirmed Jobs</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4 font-bold">{w.completedJobsCount}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Indicative Daily Rate</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4 font-mono">₹{w.dailyRateInr}/day</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Simulated eKYC</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4">
                  {w.simulatedEkycVerified ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="h-4 w-4" /> Verified Demo
                    </span>
                  ) : (
                    <span className="text-amber-600 font-semibold">Pending</span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-muted-foreground">Skills</td>
              {workers.map((w) => (
                <td key={w.id} className="p-4">
                  <div className="flex flex-wrap gap-1">
                    {w.skills.map((s) => (
                      <span key={s} className="rounded bg-muted px-2 py-0.5 text-xs">
                        {s}
                      </span>
                    ))}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-12 text-sm">Loading comparison...</div>}>
      <CompareContent />
    </Suspense>
  );
}
