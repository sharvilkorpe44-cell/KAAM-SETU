"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Mic, ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { FairEmploymentBrief } from "@/lib/ai/fair-employment";
import type { SmartJobDraft } from "@/lib/ai/smart-job-assistant";

export default function AiAssistantHubPage() {
  const { language } = useApp();
  const [query, setQuery] = useState(
    "I need a plumber to repair a leaking bathroom pipe near Hadapsar."
  );
  const [jobDraft, setJobDraft] = useState<SmartJobDraft | null>(null);
  const [fairBrief, setFairBrief] = useState<FairEmploymentBrief | null>(null);
  const [loading, setLoading] = useState(false);

  const runAssistants = async () => {
    setLoading(true);
    try {
      const [jobRes, fairRes] = await Promise.all([
        fetch("/api/ai/smart-job", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: query }),
        }),
        fetch("/api/ai/fair-agreement", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobId: "job_01", language }),
        }),
      ]);
      if (jobRes.ok) setJobDraft((await jobRes.json()).draft);
      if (fairRes.ok) setFairBrief((await fairRes.json()).brief);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
          <Sparkles className="h-3.5 w-3.5" />
          Modular Gemini AI Architecture (Agents 1–7)
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
          KAAM-SETU AI Assistant Hub
        </h1>
        <p className="text-sm text-muted-foreground">
          Test Smart Job structuring, Fair Employment briefings, or launch Voice &amp; Visual AI agents.
        </p>
      </div>

      {/* Quick Launchers for Specialized Agents */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link
          href="/worker/voice-onboarding"
          className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 space-y-2"
        >
          <Mic className="h-6 w-6 text-saffron-500" />
          <div className="font-bold">Agent 1: Voice Onboarding</div>
          <p className="text-xs text-muted-foreground">Marathi, Hindi, English speech to worker profile</p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
            Launch <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
        <Link
          href="/worker/portfolio"
          className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 space-y-2"
        >
          <Sparkles className="h-6 w-6 text-teal-600" />
          <div className="font-bold">Agent 2: Visual Skill AI</div>
          <p className="text-xs text-muted-foreground">Photo-to-portfolio with human confirmation</p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
            Launch <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
        <Link
          href="/discover"
          className="rounded-2xl border border-border bg-card p-5 hover:border-primary/50 space-y-2"
        >
          <ShieldCheck className="h-6 w-6 text-emerald-600" />
          <div className="font-bold">Agent 3: Explainable Matcher</div>
          <p className="text-xs text-muted-foreground">Hybrid skill + distance + trust ranking</p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
            Launch <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>

      {/* Interactive Smart Job + Fair Employment Sandbox */}
      <div className="rounded-3xl border border-border bg-card p-6 space-y-4">
        <h2 className="font-bold text-lg">Agents 5 &amp; 7: Smart Job + Fair Employment Preview</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
          />
          <button
            type="button"
            onClick={runAssistants}
            disabled={loading}
            className="h-11 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
          >
            {loading ? "Running AI..." : "Analyze Requirement"}
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {jobDraft && (
            <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
              <div className="font-bold text-sm text-primary">Structured Job Output</div>
              <div><strong>Title:</strong> {jobDraft.title}</div>
              <div><strong>Trade:</strong> {jobDraft.trade}</div>
              <div><strong>Location:</strong> {jobDraft.locality}, {jobDraft.city}</div>
              <div><strong>Duration:</strong> {jobDraft.estimatedDuration}</div>
              <div><strong>Indicative Wage:</strong> ₹{jobDraft.indicativeBudgetMin}–₹{jobDraft.indicativeBudgetMax}</div>
              <div className="text-muted-foreground pt-1">{jobDraft.wageDisclaimer}</div>
            </div>
          )}

          {fairBrief && (
            <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-2 text-xs">
              <div className="font-bold text-sm text-saffron-600">
                Fair Employment Brief ({fairBrief.language.toUpperCase()})
              </div>
              <div>{fairBrief.responsibilities}</div>
              <div>{fairBrief.paymentTerms}</div>
              <div>{fairBrief.safetyRequirements}</div>
              <div>{fairBrief.disputeResolution}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
