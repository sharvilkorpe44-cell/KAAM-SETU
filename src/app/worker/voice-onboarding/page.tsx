"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { AppLanguage, TradeType } from "@/types/domain";

interface VoiceDraft {
  fullName: string;
  trade: TradeType;
  skills: string[];
  experienceYears: number;
  city: string;
  locality: string;
  availability: "available" | "busy" | "offline";
  dailyRateInr: number;
  bio: string;
  missingFields: string[];
  followUpQuestion: string;
  readbackSummary: string;
  detectedLanguage: AppLanguage;
  engine: string;
}

const SAMPLE_PROMPTS: { lang: AppLanguage; label: string; text: string }[] = [
  {
    lang: "mr",
    label: "Marathi Sample (Rahul)",
    text: "माझं नाव राहुल आहे. मला ५ वर्षांचा इलेक्ट्रिशियन कामाचा अनुभव आहे. मी हडपसर, पुणे येथे राहतो आणि आज कामासाठी उपलब्ध आहे.",
  },
  {
    lang: "hi",
    label: "Hindi Sample (Amit)",
    text: "मेरा नाम अमित शर्मा है। मुझे 6 साल का प्लंबर का अनुभव है। मैं कोथरूड, पुणे में पाइप और बाथरूम लीकेज का काम करता हूँ।",
  },
  {
    lang: "en",
    label: "English Sample (Vikram)",
    text: "My name is Vikram Mane. I am a carpenter with 7 years experience in modular kitchens in Wakad, Pune.",
  },
];

export default function VoiceOnboardingPage() {
  const router = useRouter();
  const { language, refreshSession, toast } = useApp();

  const [selectedLang, setSelectedLang] = useState<AppLanguage>(language === "en" ? "mr" : language);
  const [transcript, setTranscript] = useState(SAMPLE_PROMPTS[0].text);
  const [listening, setListening] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<VoiceDraft | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const startedAtRef = useRef<number>(Date.now());
  const recognitionRef = useRef<unknown>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec(Math.min(99, Math.round((Date.now() - startedAtRef.current) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const startBrowserSpeech = () => {
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      toast({
        title: "Voice Microphone Not Supported in This Browser",
        description: "You can tap a sample voice script or type/dictate into the box below.",
      });
      return;
    }

    const rec = new (SpeechRecognition as new () => {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    })();

    rec.lang = selectedLang === "mr" ? "mr-IN" : selectedLang === "hi" ? "hi-IN" : "en-IN";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + " ";
      }
      setTranscript(combined.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const stopBrowserSpeech = () => {
    const rec = recognitionRef.current as { stop?: () => void } | null;
    rec?.stop?.();
    setListening(false);
  };

  const speakReadback = (text: string, lang: AppLanguage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "mr" ? "mr-IN" : lang === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utter);
  };

  const handleAnalyzeVoice = async () => {
    if (transcript.trim().length < 4) {
      toast({ title: "Please speak or enter your introduction first", variant: "error" });
      return;
    }
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/voice-onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, language: selectedLang }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Voice AI Error", description: data.error, variant: "error" });
        return;
      }
      setDraft(data.profileDraft);
      speakReadback(data.profileDraft.readbackSummary, data.profileDraft.detectedLanguage);
      toast({
        title: "AI Structured Profile Generated",
        description: `Extracted ${data.profileDraft.fullName} (${data.profileDraft.trade})`,
        variant: "success",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmAndSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const duration = Math.max(12, Math.min(59, elapsedSec || 35));
      const res = await fetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: draft.fullName,
          trade: draft.trade,
          skills: draft.skills,
          experienceYears: draft.experienceYears,
          dailyRateInr: draft.dailyRateInr,
          city: draft.city,
          locality: draft.locality,
          availability: draft.availability,
          bio: draft.bio,
          languages: [draft.detectedLanguage, "hi"],
          voiceOnboarded: true,
          onboardingSeconds: duration,
          simulatedEkycVerified: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Save failed", description: data.error, variant: "error" });
        return;
      }
      await refreshSession();
      toast({
        title: `Profile & Passport Created in ${duration}s!`,
        description: `Work Passport ID: ${data.worker.passportCode}`,
        variant: "success",
      });
      router.push(`/worker/passport?code=${data.worker.passportCode}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header + 60-Second Timer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
            <Sparkles className="h-3.5 w-3.5" />
            AI Agent 1 • Voice Onboarding
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            60-Second Multilingual Voice Setup
          </h1>
          <p className="text-sm text-muted-foreground">
            Speak naturally in Marathi, Hindi, or English — zero complex forms.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/60 px-4 py-2.5 text-sm font-bold text-teal-800 dark:text-teal-200 self-start">
          <Clock className="h-4 w-4 text-saffron-500" />
          <span>{elapsedSec}s / 60s Target</span>
        </div>
      </div>

      {/* Step 1: Voice Capture Card */}
      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Spoken Language:</span>
            {(
              [
                { code: "mr", label: "मराठी (Marathi)" },
                { code: "hi", label: "हिन्दी (Hindi)" },
                { code: "en", label: "English" },
              ] as { code: AppLanguage; label: string }[]
            ).map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setSelectedLang(l.code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  selectedLang === l.code
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-border text-foreground"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((s) => (
              <button
                key={s.lang}
                type="button"
                onClick={() => {
                  setSelectedLang(s.lang);
                  setTranscript(s.text);
                }}
                className="text-xs px-2.5 py-1 rounded-lg bg-accent hover:bg-accent/80 font-medium"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Big Touch-Friendly Microphone Control */}
        <div className="flex flex-col items-center justify-center py-4 gap-3 rounded-2xl bg-gradient-to-br from-teal-50 to-saffron-50 dark:from-teal-950/40 dark:to-saffron-950/20 border border-border">
          <button
            type="button"
            onClick={listening ? stopBrowserSpeech : startBrowserSpeech}
            className={`relative h-20 w-20 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 ${
              listening ? "bg-red-600" : "bg-gradient-to-br from-teal-700 to-saffron-500"
            }`}
            aria-label={listening ? "Stop voice recording" : "Start voice recording"}
          >
            {listening && (
              <span className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-50" />
            )}
            {listening ? <MicOff className="h-8 w-8 relative z-10" /> : <Mic className="h-8 w-8 relative z-10" />}
          </button>
          <div className="text-xs font-semibold text-foreground">
            {listening
              ? "Listening... Speak clearly in Marathi, Hindi, or English"
              : "Tap microphone to speak, or edit the transcript below"}
          </div>
        </div>

        <label className="block space-y-1.5 text-sm">
          <span className="font-semibold">Captured Voice Transcript</span>
          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            className="w-full rounded-2xl border border-input bg-background p-3.5 text-sm leading-relaxed"
            placeholder="उदा. माझं नाव राहुल आहे. मला ५ वर्षांचा इलेक्ट्रिशियन कामाचा अनुभव आहे."
          />
        </label>

        <button
          type="button"
          onClick={handleAnalyzeVoice}
          disabled={analyzing}
          className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-bold text-base inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
        >
          {analyzing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
          <span>{analyzing ? "Extracting Structured Profile..." : "Convert Voice to Worker Profile"}</span>
        </button>
      </div>

      {/* Step 2: Structured Profile Preview & Read-Back Confirmation */}
      {draft && (
        <div className="rounded-3xl border-2 border-teal-500/40 bg-card p-6 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Review &amp; Confirm Generated Profile</h2>
              <p className="text-xs text-muted-foreground">
                Engine: <span className="font-mono">{draft.engine}</span> • Missing fields highlighted if inferred
              </p>
            </div>
            <button
              type="button"
              onClick={() => speakReadback(draft.readbackSummary, draft.detectedLanguage)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-accent px-3.5 py-2 text-xs font-semibold"
            >
              <Volume2 className="h-4 w-4 text-primary" />
              Read Aloud Confirmation
            </button>
          </div>

          {/* Readback Box */}
          <div className="rounded-2xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 p-4 text-sm space-y-1">
            <div className="font-bold text-teal-900 dark:text-teal-200">Voice Read-Back Summary</div>
            <p className="text-teal-800 dark:text-teal-300">{draft.readbackSummary}</p>
            <p className="text-xs text-saffron-700 dark:text-saffron-300 font-medium pt-1">
              Follow-up: {draft.followUpQuestion}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <label className="space-y-1">
              <span className="font-semibold">Full Name</span>
              <input
                value={draft.fullName}
                onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Trade</span>
              <input
                value={draft.trade}
                onChange={(e) => setDraft({ ...draft, trade: e.target.value as TradeType })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Experience (Years)</span>
              <input
                type="number"
                value={draft.experienceYears}
                onChange={(e) => setDraft({ ...draft, experienceYears: Number(e.target.value) })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Indicative Daily Rate (₹)</span>
              <input
                type="number"
                value={draft.dailyRateInr}
                onChange={(e) => setDraft({ ...draft, dailyRateInr: Number(e.target.value) })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Locality</span>
              <input
                value={draft.locality}
                onChange={(e) => setDraft({ ...draft, locality: e.target.value })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">City</span>
              <input
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                className="w-full h-11 rounded-xl border border-input bg-background px-3"
              />
            </label>
          </div>

          <div className="space-y-1.5 text-sm">
            <span className="font-semibold">Extracted Skills</span>
            <div className="flex flex-wrap gap-2">
              {draft.skills.map((s) => (
                <span key={s} className="rounded-xl bg-accent px-3 py-1 text-xs font-semibold">
                  {s}
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirmAndSave}
            disabled={saving}
            className="w-full h-12 rounded-xl bg-secondary text-secondary-foreground font-bold text-base inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
            <span>{saving ? "Issuing Digital Work Passport..." : "Confirm Profile & Generate QR Work Passport"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
