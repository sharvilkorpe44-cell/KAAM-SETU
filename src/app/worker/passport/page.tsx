"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Printer,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { useApp } from "@/components/AppProvider";
import type { WorkerProfile, WorkPassportRecord } from "@/types/domain";

function PassportContent() {
  const searchParams = useSearchParams();
  const { persona, toast } = useApp();
  const requestedCode = searchParams.get("code") || persona.workerId || "wrk_01";

  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [passport, setPassport] = useState<WorkPassportRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [verifyUrl, setVerifyUrl] = useState<string>("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadPassport = useCallback(async () => {
    setLoading(true);
    setIsPrivate(false);
    try {
      const res = await fetch(`/api/passport/${encodeURIComponent(requestedCode)}`);
      if (res.status === 403) {
        setIsPrivate(true);
        const wRes = await fetch(`/api/workers/${encodeURIComponent(requestedCode)}`);
        if (wRes.ok) {
          const wData = await wRes.json();
          setWorker(wData.worker);
        }
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setWorker(data.worker);
        setPassport(data.passport);
        setQrDataUrl(data.qrDataUrl);
        setVerifyUrl(data.verifyUrl);
      }
    } finally {
      setLoading(false);
    }
  }, [requestedCode]);

  useEffect(() => {
    loadPassport();
  }, [loadPassport]);

  const handleToggleVisibility = async () => {
    if (!worker) return;
    const next = !worker.privacySettings.publicPassport;
    const res = await fetch(`/api/workers/${worker.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ privacySettings: { publicPassport: next } }),
    });
    if (res.ok) {
      toast({
        title: next ? "Passport Set to Public" : "Passport Set to Private",
        description: next
          ? "Anyone scanning your QR code can verify your skills."
          : "Public QR verification is paused by your privacy setting.",
        variant: "success",
      });
      await loadPassport();
    }
  };

  const handlePassportAction = async (action: "revoke" | "reissue") => {
    if (!passport) return;
    const res = await fetch(`/api/passport/${passport.passportCode}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        reason: action === "revoke" ? "Worker requested credential pause/re-issuance" : undefined,
      }),
    });
    if (res.ok) {
      toast({
        title: action === "revoke" ? "Passport Revoked" : "Passport Re-issued",
        variant: "success",
      });
      await loadPassport();
    }
  };

  const handleDownloadPhysicalIdCard = () => {
    if (!worker || !passport) return;
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: [85.6, 54] });

    // Front of PVC ID Card
    doc.setFillColor(15, 118, 110);
    doc.rect(0, 0, 85.6, 15, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text("KAAM-SETU WORK PASSPORT", 4, 7.2);
    doc.setFontSize(6);
    doc.text("Har Hunar Ki Pehchaan", 4, 11.5);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text(worker.fullName, 4, 22);
    doc.setFontSize(7.5);
    doc.setTextColor(15, 118, 110);
    doc.text(`${worker.trade} • ${worker.experienceYears} yrs exp`, 4, 26.5);
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(6.5);
    doc.text(`${worker.locality}, ${worker.city}`, 4, 31);
    doc.text(`ID: ${passport.passportCode}`, 4, 35.5);
    doc.text(`Trust Score: ${worker.trustScore}/100  |  Rating: ${worker.ratingAvg.toFixed(1)}/5`, 4, 40);
    doc.setFontSize(5.2);
    doc.text("Ed25519 Signed Demo Credential (Not Gov ID)", 4, 49);

    if (qrDataUrl) {
      doc.addImage(qrDataUrl, "PNG", 56, 17, 25, 25);
      doc.setFontSize(5);
      doc.text("SCAN TO VERIFY", 61.5, 45);
    }

    doc.save(`${passport.passportCode}-Physical-ID-Card.pdf`);
    toast({ title: "Physical ID Card PDF Downloaded", variant: "success" });
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="h-96 rounded-3xl bg-muted animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Digital Work Passport
          </h1>
          <p className="text-sm text-muted-foreground">
            Portable, Ed25519-signed credential with worker-controlled visibility.
          </p>
        </div>
        {worker && (
          <button
            type="button"
            onClick={handleToggleVisibility}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs font-bold shadow-sm"
          >
            {worker.privacySettings.publicPassport ? (
              <>
                <Eye className="h-4 w-4 text-emerald-600" />
                <span>Public QR Enabled</span>
              </>
            ) : (
              <>
                <EyeOff className="h-4 w-4 text-amber-600" />
                <span>Private Mode Active</span>
              </>
            )}
          </button>
        )}
      </div>

      {isPrivate ? (
        <div className="rounded-3xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-8 text-center space-y-3">
          <EyeOff className="h-10 w-10 text-amber-600 mx-auto" />
          <h2 className="text-xl font-bold">Work Passport is Currently Private</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            The worker has restricted public QR verification. Toggle &ldquo;Public QR Enabled&rdquo; above to make it verifiable again.
          </p>
        </div>
      ) : worker && passport ? (
        <div className="rounded-3xl border border-border bg-card shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-teal-900 via-teal-800 to-saffron-600 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-teal-200">
                KAAM-SETU • Digital Work Passport
              </div>
              <div className="font-mono text-xl sm:text-2xl font-extrabold mt-0.5">
                {passport.passportCode}
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold self-start ${
                passport.status === "active"
                  ? "bg-emerald-500 text-white"
                  : "bg-red-600 text-white"
              }`}
            >
              {passport.status === "active" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              {passport.status.toUpperCase()}
            </span>
          </div>

          <div className="p-6 grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-8 space-y-4">
              <div className="flex items-center gap-4">
                <img
                  src={worker.avatarUrl}
                  alt={worker.fullName}
                  className="h-20 w-20 rounded-2xl border border-border object-cover"
                />
                <div>
                  <h2 className="text-2xl font-bold">{worker.fullName}</h2>
                  <p className="text-sm font-semibold text-primary">
                    {worker.trade} • {worker.experienceYears} years exp
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {worker.locality}, {worker.city}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {worker.skills.map((s) => (
                  <span key={s} className="rounded-lg bg-muted px-2.5 py-1 text-xs font-medium">
                    {s}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-2xl bg-muted/50 p-3.5 text-center">
                <div>
                  <div className="text-xl font-extrabold text-primary">{worker.trustScore}/100</div>
                  <div className="text-[11px] text-muted-foreground">Trust Score</div>
                </div>
                <div>
                  <div className="text-xl font-extrabold text-saffron-600">
                    {worker.ratingAvg.toFixed(1)}★
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {worker.ratingCount} Reviews
                  </div>
                </div>
                <div>
                  <div className="text-xl font-extrabold">{worker.completedJobsCount}</div>
                  <div className="text-[11px] text-muted-foreground">Confirmed Jobs</div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Cryptographic Ed25519 JWS signed by {passport.issuer}. Represents KAAM-SETU platform skill &amp; work verification (simulated eKYC demo, not a government ID).
                </span>
              </div>
            </div>

            {/* QR Code Column */}
            <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-border bg-white text-slate-900 p-4 space-y-3">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Work Passport QR Code" className="h-48 w-48" />
              ) : (
                <QrCode className="h-32 w-32 text-teal-800" />
              )}
              <div className="text-center space-y-1">
                <div className="text-xs font-bold">Scan to Verify Cryptographically</div>
                <div className="text-[10px] font-mono text-slate-500 break-all">{verifyUrl}</div>
              </div>
              <Link
                href={`/verify/${passport.passportCode}`}
                className="w-full h-10 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Live Verifier
              </Link>
            </div>
          </div>

          <div className="px-6 py-4 bg-muted/40 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>
                Issued {new Date(passport.issuedAt).toLocaleDateString("en-IN")} • Expires{" "}
                {new Date(passport.expiresAt).toLocaleDateString("en-IN")}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPhysicalIdCard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-secondary text-secondary-foreground px-3 py-1.5 font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                Download ID Card (PDF)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 font-semibold hover:bg-muted"
              >
                <Printer className="h-3.5 w-3.5" />
                Print Card
              </button>
              <button
                type="button"
                onClick={() => handlePassportAction("reissue")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 font-semibold hover:bg-muted"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Re-issue Ed25519 JWT
              </button>
              {passport.status === "active" && (
                <button
                  type="button"
                  onClick={() => handlePassportAction("revoke")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 text-red-600 px-3 py-1.5 font-semibold hover:bg-red-50"
                >
                  Revoke Credential
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function WorkerPassportPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto px-4 py-12 text-sm">Loading Work Passport...</div>}>
      <PassportContent />
    </Suspense>
  );
}
