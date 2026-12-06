"use client";

import React from "react";
import { CheckCircle2, Info, ShieldCheck, TrendingUp } from "lucide-react";
import type { TrustScoreResult } from "@/types/domain";

export function TrustScoreCard({
  trustScore,
  breakdown,
  compact = false,
}: {
  trustScore: number;
  breakdown: TrustScoreResult;
  compact?: boolean;
}) {
  const tier =
    trustScore >= 85
      ? { label: "High Verified Trust", color: "text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-950" }
      : trustScore >= 60
      ? { label: "Growing Trust Profile", color: "text-teal-700 bg-teal-100 dark:text-teal-300 dark:bg-teal-950" }
      : { label: "New / Building Trust", color: "text-amber-700 bg-amber-100 dark:text-amber-300 dark:bg-amber-950" };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 text-white flex flex-col items-center justify-center shadow-sm">
            <span className="text-xl font-bold leading-none">{trustScore}</span>
            <span className="text-[10px] opacity-80">/ 100</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base">Transparent Trust Score</h3>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tier.color}`}>
                {tier.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Updated: {new Date(breakdown.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-teal-700 dark:text-teal-300 font-medium">
          <ShieldCheck className="h-4 w-4" />
          <span>Explainable 6-Factor Score</span>
        </div>
      </div>

      {/* Component breakdown */}
      <div className="mt-5 space-y-3">
        {breakdown.components.map((comp) => {
          const pct = Math.round((comp.score / comp.weight) * 100);
          return (
            <div key={comp.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">{comp.label}</span>
                <span className="font-mono font-semibold text-teal-700 dark:text-teal-300">
                  {comp.score} / {comp.weight}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-600 to-saffron-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              {!compact && (
                <p className="text-[11px] text-muted-foreground">{comp.explanation}</p>
              )}
            </div>
          );
        })}
      </div>

      {!compact && breakdown.recommendations.length > 0 && (
        <div className="mt-5 rounded-xl bg-accent/60 border border-border p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <TrendingUp className="h-4 w-4 text-saffron-600" />
            <span>How to improve this score</span>
          </div>
          <ul className="space-y-1">
            {breakdown.recommendations.map((rec, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 shrink-0 mt-0.5" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-4 flex items-start gap-2 text-[11px] text-muted-foreground bg-muted/50 rounded-lg p-2.5">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-teal-600" />
        <span>
          Fair Access Guarantee: A lower score never blocks a worker from applying to jobs or accessing KAAM-SETU opportunities. No opaque AI rejections.
        </span>
      </div>
    </div>
  );
}
