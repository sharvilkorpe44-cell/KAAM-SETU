"use client";

import React, { useEffect, useState } from "react";
import { Award, BarChart3, Clock, Info, Mic, ShieldCheck, TrendingUp, Users } from "lucide-react";
import type { PlatformMetrics } from "@/types/domain";

export default function ImpactAnalyticsPage() {
  const [metrics, setMetrics] = useState<PlatformMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setMetrics(d.metrics || null))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !metrics) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-4">
        <div className="h-32 rounded-3xl bg-muted animate-pulse" />
        <div className="h-72 rounded-3xl bg-muted animate-pulse" />
      </div>
    );
  }

  const s = metrics.seeded;
  const l = metrics.live;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          <BarChart3 className="h-3.5 w-3.5" />
          Transparent Impact &amp; Telemetry
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
          Social Impact &amp; Workforce Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Seeded demonstration baseline metrics are displayed separately from live platform actions created during this session.
        </p>
      </div>

      {/* Transparency Banner */}
      <div className="rounded-2xl border border-teal-300 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 p-4 text-xs flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-teal-700" />
        <span>
          <strong>Reporting Integrity:</strong> Seeded demo profiles (20 workers, 8 sample jobs) are separated from Live Session data so simulated hackathon data is never misrepresented as real-world social impact.
        </span>
      </div>

      {/* Live Session Metrics */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
          Live Platform Activity (Real-Time Session Data)
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Live Workers Onboarded", val: l.workersOnboarded, icon: Users },
            { label: "Live Jobs Posted", val: l.jobsPosted, icon: Award },
            { label: "Live Completed Jobs", val: l.completedJobs, icon: ShieldCheck },
            { label: "Live Voice Profiles", val: l.voiceCreatedProfiles, icon: Mic },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-emerald-300/60 bg-card p-5 shadow-sm">
                <Icon className="h-5 w-5 text-emerald-600 mb-2" />
                <div className="text-3xl font-extrabold">{item.val}</div>
                <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Seeded Demonstration Baseline */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Seeded Demonstration Dataset (Simulated Baseline)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            { label: "Seeded Workers", val: s.workersOnboarded, icon: Users },
            { label: "Sample Jobs", val: s.jobsPosted, icon: Award },
            { label: "Completed Hires", val: s.completedJobs, icon: ShieldCheck },
            { label: "Verified Portfolios", val: s.verifiedPortfolios, icon: Award },
            { label: "Voice Profiles", val: s.voiceCreatedProfiles, icon: Mic },
            { label: "Avg Voice Onboarding", val: `${s.avgOnboardingSeconds || 46}s`, icon: Clock },
            { label: "Avg Response Rate", val: `${s.avgResponseRate}%`, icon: TrendingUp },
            {
              label: "Est. Monthly Uplift (Demo)",
              val: `₹${s.estimatedMonthlyUpliftInr.toLocaleString("en-IN")}`,
              icon: TrendingUp,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-2xl border border-border bg-card p-4">
                <Icon className="h-4 w-4 text-primary mb-2" />
                <div className="text-2xl font-extrabold">{item.val}</div>
                <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Concluding Hackathon Vision Statement */}
      <div className="rounded-3xl bg-gradient-to-r from-teal-900 to-saffron-600 text-white p-6 sm:p-8 text-center space-y-2 shadow-md">
        <div className="text-xs font-bold uppercase tracking-widest text-saffron-200">
          KAAM-SETU Mission
        </div>
        <p className="text-lg sm:text-xl font-bold max-w-3xl mx-auto">
          &ldquo;India has millions of skilled workers. KAAM-SETU makes every skill visible, every achievement verifiable, and every worker discoverable.&rdquo;
        </p>
      </div>
    </div>
  );
}
