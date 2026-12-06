"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Info, Loader2, Sparkles } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { SmartJobDraft } from "@/lib/ai/smart-job-assistant";
import type { TradeType } from "@/types/domain";

const TRADES: TradeType[] = [
  "Plumber",
  "Electrician",
  "Mason",
  "Carpenter",
  "Painter",
  "Welder",
  "Tile Setter",
  "AC Technician",
  "General Construction",
];

const INITIAL_DRAFT: SmartJobDraft = {
  title: "",
  trade: "Plumber",
  requiredSkills: ["Pipe Fitting", "Leak Repair"],
  city: "Pune",
  locality: "Hadapsar",
  estimatedDuration: "Half day (3-4 hours)",
  indicativeBudgetMin: 650,
  indicativeBudgetMax: 1100,
  description: "",
  wageDisclaimer:
    "Indicative benchmark only based on standard reference ranges; final wages are mutually agreed between customer and worker.",
  engine: "smart-parser-fallback",
};

export default function NewJobPage() {
  const router = useRouter();
  const { persona, toast } = useApp();

  const [prompt, setPrompt] = useState(
    "I need a plumber to repair a leaking bathroom pipe near Hadapsar."
  );
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [skillsInput, setSkillsInput] = useState("Pipe Fitting, Leak Repair");
  const [draft, setDraft] = useState<SmartJobDraft>(INITIAL_DRAFT);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/smart-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Assistant Error", description: data.error, variant: "error" });
        return;
      }
      setDraft(data.draft);
      setSkillsInput((data.draft.requiredSkills || []).join(", "));
      toast({
        title: "AI Auto-Filled Job Form",
        description: `${data.draft.trade} in ${data.draft.locality}, ${data.draft.city}`,
        variant: "success",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.title.trim().length < 4 || draft.description.trim().length < 8) {
      toast({
        title: "Complete Job Title & Description",
        description: "Click Auto-Fill with Smart AI above or type at least a short title and description.",
        variant: "error",
      });
      return;
    }
    setPublishing(true);
    try {
      const skills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: persona.role === "customer" ? persona.profileId : "cust_01",
          customerName: persona.role === "customer" ? persona.fullName : "Ananya Deshmukh",
          title: draft.title,
          description: draft.description,
          trade: draft.trade,
          requiredSkills: skills.length > 0 ? skills : [draft.trade],
          city: draft.city,
          locality: draft.locality,
          estimatedDuration: draft.estimatedDuration,
          indicativeBudgetMin: Number(draft.indicativeBudgetMin),
          indicativeBudgetMax: Number(draft.indicativeBudgetMax),
          aiGenerated: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Publish Error", description: data.error, variant: "error" });
        return;
      }
      toast({
        title: "Job Published!",
        description: "Showing top matched workers for your job.",
        variant: "success",
      });
      router.push(`/jobs/${data.job.id}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
          <Sparkles className="h-3.5 w-3.5" />
          AI Agent 5 • Smart Job Assistant
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
          Post a Job (Smart AI or Manual)
        </h1>
        <p className="text-sm text-muted-foreground">
          Describe what you need to auto-fill with AI, or fill in the job details directly below.
        </p>
      </div>

      {/* Natural Language Box */}
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-4">
        <label className="block space-y-1.5 text-sm">
          <span className="font-semibold">Describe Your Requirement (Optional AI Auto-Fill)</span>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full rounded-2xl border border-input bg-background p-3.5 text-sm"
            placeholder="e.g. I need a plumber to repair a leaking bathroom pipe near Hadapsar."
          />
        </label>

        <div className="flex flex-wrap gap-2 text-xs">
          {[
            "I need a plumber to repair a leaking bathroom pipe near Hadapsar.",
            "Need an electrician in Kothrud for 8-way MCB box and inverter wiring.",
            "Looking for a tile setter in Andheri West for bathroom epoxy grouting.",
          ].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setPrompt(ex)}
              className="rounded-lg bg-accent px-3 py-1.5 font-medium text-left"
            >
              {ex}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{generating ? "Structuring Job..." : "Auto-Fill Job Form with Smart AI"}</span>
        </button>
      </div>

      {/* Editable Job Form (always visible for direct manual entry too) */}
      <form onSubmit={handlePublish} className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Job Details</h2>
          <span className="text-xs font-mono text-muted-foreground">{draft.engine}</span>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <label className="space-y-1">
            <span className="font-semibold">Job Title *</span>
            <input
              required
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="e.g. Bathroom Pipe Leak Repair"
              className="w-full h-11 rounded-xl border border-input bg-background px-3"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Required Trade</span>
            <select
              value={draft.trade}
              onChange={(e) => setDraft({ ...draft, trade: e.target.value as TradeType })}
              className="w-full h-11 rounded-xl border border-input bg-background px-3"
            >
              {TRADES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Locality *</span>
            <input
              required
              value={draft.locality}
              onChange={(e) => setDraft({ ...draft, locality: e.target.value })}
              className="w-full h-11 rounded-xl border border-input bg-background px-3"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">City *</span>
            <input
              required
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              className="w-full h-11 rounded-xl border border-input bg-background px-3"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Estimated Duration</span>
            <input
              value={draft.estimatedDuration}
              onChange={(e) => setDraft({ ...draft, estimatedDuration: e.target.value })}
              className="w-full h-11 rounded-xl border border-input bg-background px-3"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-semibold">Indicative Min (₹)</span>
              <input
                type="number"
                value={draft.indicativeBudgetMin}
                onChange={(e) => setDraft({ ...draft, indicativeBudgetMin: Number(e.target.value) })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Indicative Max (₹)</span>
              <input
                type="number"
                value={draft.indicativeBudgetMax}
                onChange={(e) => setDraft({ ...draft, indicativeBudgetMax: Number(e.target.value) })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
          </div>
        </div>

        <label className="block space-y-1 text-sm">
          <span className="font-semibold">Required Skills (comma-separated)</span>
          <input
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            className="w-full h-11 rounded-xl border border-input bg-background px-3"
          />
        </label>

        <label className="block space-y-1 text-sm">
          <span className="font-semibold">Job Description *</span>
          <textarea
            required
            rows={3}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            placeholder="Describe the work scope, site location, and tools/materials..."
            className="w-full rounded-xl border border-input bg-background p-3 text-sm"
          />
        </label>

        <div className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground flex items-start gap-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
          <span>{draft.wageDisclaimer}</span>
        </div>

        <button
          type="submit"
          disabled={publishing}
          className="w-full h-12 rounded-xl bg-secondary text-secondary-foreground font-bold text-base inline-flex items-center justify-center gap-2"
        >
          {publishing ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
          <span>{publishing ? "Publishing..." : "Publish Job & Find Matched Workers"}</span>
        </button>
      </form>
    </div>
  );
}
