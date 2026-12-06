"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, Film, Loader2, Sparkles, Upload } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { enqueueOfflineAction } from "@/lib/offline-db";
import type { VisualSkillAnalysis } from "@/lib/ai/visual-skill";
import type { PortfolioItem, TradeType, WorkerProfile } from "@/types/domain";

function makeSampleUploadDataUrl(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
    <rect width="640" height="420" fill="#134e4a"/>
    <rect x="30" y="30" width="580" height="360" rx="16" fill="none" stroke="${color}" stroke-width="4"/>
    <circle cx="320" cy="175" r="56" fill="${color}" opacity="0.85"/>
    <text x="320" y="290" text-anchor="middle" font-family="system-ui,sans-serif" font-size="24" font-weight="700" fill="#ffffff">${label}</text>
    <text x="320" y="325" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" fill="#cbd5e1">Uploaded Field Photo • ${Date.now().toString().slice(-4)}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${typeof window !== "undefined" ? btoa(svg) : ""}`;
}

export default function PortfolioGalleryPage() {
  const { persona, isOnline, toast } = useApp();
  const activeWorkerId = persona.workerId || "wrk_01";

  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [beforeUrl, setBeforeUrl] = useState<string>("");
  const [videoUrl, setVideoUrl] = useState<string>("");
  const [fileName, setFileName] = useState<string>("electrical-panel-work.jpg");
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [analysis, setAnalysis] = useState<VisualSkillAnalysis | null>(null);
  const [humanConfirmed, setHumanConfirmed] = useState(false);

  const loadPortfolio = async () => {
    const res = await fetch(`/api/workers/${activeWorkerId}`);
    if (res.ok) {
      const data = await res.json();
      setWorker(data.worker);
      setItems(data.portfolio || []);
    }
  };

  useEffect(() => {
    loadPortfolio();
  }, [activeWorkerId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max 4 MB allowed.", variant: "error" });
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(String(reader.result));
      setAnalysis(null);
      setHumanConfirmed(false);
    };
    reader.readAsDataURL(file);
  };

  const handleBeforeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast({ title: "Before photo too large", description: "Max 4 MB allowed.", variant: "error" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setBeforeUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast({ title: "Video too large", description: "Max 8 MB allowed.", variant: "error" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setVideoUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleAnalyzePhoto = async () => {
    if (!previewUrl) {
      toast({ title: "Select or capture a work photo first", variant: "error" });
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "analyze",
          imageDataUrl: previewUrl,
          fileName,
          hintTrade: worker?.trade,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Analysis failed", description: data.error, variant: "error" });
        return;
      }
      setAnalysis(data.analysis);
      toast({
        title: "AI Visual Skill Recognition Complete",
        description: `Detected ${data.analysis.suggestedTrade} (${Math.round(data.analysis.confidence * 100)}% confidence)`,
        variant: "success",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveConfirmed = async () => {
    if (!analysis || !humanConfirmed) {
      toast({
        title: "Human Confirmation Required",
        description: "Please confirm that this photo represents your real completed work.",
        variant: "error",
      });
      return;
    }
    setSaving(true);
    const payload = {
      action: "save",
      workerId: activeWorkerId,
      title: analysis.portfolioTitle,
      description: analysis.professionalDescription,
      trade: analysis.suggestedTrade,
      detectedSkills: analysis.detectedSkills,
      imageUrl: previewUrl,
      beforeImageUrl: beforeUrl || undefined,
      videoUrl: videoUrl || undefined,
      aiConfidence: analysis.confidence,
      humanConfirmed: true,
    };
    try {
      if (!isOnline) {
        await enqueueOfflineAction({
          type: "portfolio_upload",
          endpoint: "/api/portfolio",
          payload,
        });
        toast({
          title: "Saved to Offline Upload Queue",
          description: "Your portfolio evidence will upload automatically once internet returns.",
        });
        setPreviewUrl("");
        setBeforeUrl("");
        setVideoUrl("");
        setAnalysis(null);
        setHumanConfirmed(false);
        return;
      }
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Save error", description: data.error, variant: "error" });
        return;
      }
      toast({
        title: data.duplicateDetected ? "Saved with Duplicate Review Signal" : "Portfolio Evidence Verified!",
        description: `Trust Score updated to ${data.worker?.trustScore ?? ""}/100`,
        variant: "success",
      });
      setPreviewUrl("");
      setBeforeUrl("");
      setVideoUrl("");
      setAnalysis(null);
      setHumanConfirmed(false);
      await loadPortfolio();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
          <Sparkles className="h-3.5 w-3.5" />
          AI Agent 2 • Visual Skill Recognition
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
          Photo-to-Portfolio Evidence Gallery
        </h1>
        <p className="text-sm text-muted-foreground">
          Upload a photograph of your work. AI suggests trade, skills &amp; title — you confirm before publishing.
        </p>
      </div>

      {/* Upload + AI Analysis Panel */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-base">1. Upload or Capture Site Photo</h2>
          <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/40 hover:bg-muted/70 p-6 cursor-pointer text-center">
            <Camera className="h-8 w-8 text-primary" />
            <span className="text-sm font-semibold">Tap to Upload Photo (JPG / PNG / WebP)</span>
            <span className="text-xs text-muted-foreground">Max 4 MB • Duplicate hash checked automatically</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {/* One-tap demo sample photos for live pitch */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-muted-foreground">Quick Demo Sample Photos:</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setFileName("mcb-panel-wiring.jpg");
                  setPreviewUrl(makeSampleUploadDataUrl("MCB Panel Wiring Demo", "#f59e0b"));
                  setAnalysis(null);
                }}
                className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold"
              >
                Sample: Electrical MCB Panel
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileName("cpvc-bathroom-pipe.jpg");
                  setPreviewUrl(makeSampleUploadDataUrl("CPVC Bathroom Pipe Demo", "#0ea5e9"));
                  setBeforeUrl(makeSampleUploadDataUrl("BEFORE: Leaking Pipe Joint", "#78716c"));
                  setAnalysis(null);
                }}
                className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold"
              >
                Sample: Before &amp; After Plumbing
              </button>
            </div>
          </div>

          {/* Optional Before Photo & Work Video */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="rounded-xl border border-border bg-muted/30 p-2.5 cursor-pointer hover:bg-muted/60 text-center">
              <span className="font-semibold block">+ Before Photo (Optional)</span>
              <span className="text-[10px] text-muted-foreground">
                {beforeUrl ? "Before photo attached ✓" : "For Before/After slider"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleBeforeFileChange}
                className="sr-only"
              />
            </label>
            <label className="rounded-xl border border-border bg-muted/30 p-2.5 cursor-pointer hover:bg-muted/60 text-center">
              <span className="font-semibold inline-flex items-center gap-1">
                <Film className="h-3.5 w-3.5" /> + Work Video
              </span>
              <span className="text-[10px] text-muted-foreground block">
                {videoUrl ? "Video attached ✓" : "MP4 / WebM (max 8 MB)"}
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm"
                onChange={handleVideoFileChange}
                className="sr-only"
              />
            </label>
          </div>

          {previewUrl && (
            <div className="space-y-3">
              {beforeUrl ? (
                <BeforeAfterSlider beforeUrl={beforeUrl} afterUrl={previewUrl} title={fileName} />
              ) : (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-48 object-cover rounded-2xl border border-border"
                />
              )}
              <button
                type="button"
                onClick={handleAnalyzePhoto}
                disabled={analyzing}
                className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                <span>{analyzing ? "Analyzing Workmanship..." : "Analyze Photo with Visual AI"}</span>
              </button>
            </div>
          )}
        </div>

        {/* AI Result & Human Confirmation */}
        <div className="lg:col-span-7 rounded-3xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-base">2. AI Skill Extraction &amp; Human Confirmation</h2>
          {!analysis ? (
            <div className="rounded-2xl bg-muted/40 p-8 text-center text-sm text-muted-foreground">
              Upload or pick a sample photo and click <strong>Analyze Photo with Visual AI</strong> to generate a structured portfolio entry.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 p-3 text-xs">
                <span>
                  Suggested Trade: <strong>{analysis.suggestedTrade}</strong> • Confidence:{" "}
                  <strong>{Math.round(analysis.confidence * 100)}%</strong>
                </span>
                <span className="font-mono text-[11px]">{analysis.engine}</span>
              </div>

              {analysis.possibleDuplicate && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Duplicate Image Hash Detected: A matching image already exists on the platform. Saving will create an admin review signal.
                  </span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <label className="space-y-1">
                  <span className="font-semibold">Portfolio Title</span>
                  <input
                    value={analysis.portfolioTitle}
                    onChange={(e) => setAnalysis({ ...analysis, portfolioTitle: e.target.value })}
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Trade</span>
                  <input
                    value={analysis.suggestedTrade}
                    onChange={(e) =>
                      setAnalysis({ ...analysis, suggestedTrade: e.target.value as TradeType })
                    }
                    className="w-full h-10 rounded-xl border border-input bg-background px-3 text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-sm">
                <span className="font-semibold">Professional Description</span>
                <textarea
                  rows={2}
                  value={analysis.professionalDescription}
                  onChange={(e) =>
                    setAnalysis({ ...analysis, professionalDescription: e.target.value })
                  }
                  className="w-full rounded-xl border border-input bg-background p-3 text-sm"
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {analysis.detectedSkills.map((sk) => (
                  <span key={sk} className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold">
                    {sk}
                  </span>
                ))}
              </div>

              <p className="text-[11px] text-muted-foreground">{analysis.disclaimer}</p>

              <label className="flex items-start gap-2.5 text-xs font-medium cursor-pointer rounded-xl border border-border p-3 bg-muted/30">
                <input
                  type="checkbox"
                  checked={humanConfirmed}
                  onChange={(e) => setHumanConfirmed(e.target.checked)}
                  className="h-4 w-4 mt-0.5 rounded"
                />
                <span>
                  I confirm this photograph shows work I personally performed and approve adding it to my verified KAAM-SETU portfolio.
                </span>
              </label>

              <button
                type="button"
                onClick={handleSaveConfirmed}
                disabled={saving || !humanConfirmed}
                className="w-full h-11 rounded-xl bg-secondary text-secondary-foreground font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                <span>Save Confirmed Evidence &amp; Update Trust Score</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Existing Portfolio Grid */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold">
          {worker ? `${worker.fullName}'s Portfolio (${items.length})` : `Portfolio Items (${items.length})`}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div key={item.id} className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
              {item.beforeImageUrl ? (
                <div className="p-2 pb-0">
                  <BeforeAfterSlider
                    beforeUrl={item.beforeImageUrl}
                    afterUrl={item.imageUrl}
                    title={item.title}
                  />
                </div>
              ) : (
                <img src={item.imageUrl} alt={item.title} className="h-44 w-full object-cover" />
              )}
              {item.videoUrl && (
                <div className="px-4 pt-2">
                  <video src={item.videoUrl} controls className="w-full rounded-xl max-h-40 bg-black" />
                </div>
              )}
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-primary">{item.trade}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      item.status === "verified"
                        ? "bg-emerald-100 text-emerald-800"
                        : item.status === "flagged"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {item.status}
                  </span>
                </div>
                <h3 className="font-bold text-sm">{item.title}</h3>
                <p className="text-xs text-muted-foreground">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
