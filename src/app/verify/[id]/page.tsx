"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileKey2,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import type { PassportVerificationResult } from "@/lib/passport";
import type {
  PortfolioItem,
  VerifiedReview,
  WorkerProfile,
  WorkPassportRecord,
} from "@/types/domain";

export default function VerifyPassportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [lookupCode, setLookupCode] = useState(params.id || "KS-MH-PUN-000101");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    passport: WorkPassportRecord;
    verification: PassportVerificationResult;
    worker: WorkerProfile;
    portfolio: PortfolioItem[];
    reviews: VerifiedReview[];
  } | null>(null);

  useEffect(() => {
    fetch(`/api/passport/${encodeURIComponent(params.id)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Unable to verify passport.");
          return;
        }
        setData(json);
      })
      .catch(() => setError("Network error verifying credential."))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-4">
        <div className="h-32 rounded-3xl bg-muted animate-pulse" />
        <div className="h-64 rounded-3xl bg-muted animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <XCircle className="h-12 w-12 text-red-600 mx-auto" />
        <h1 className="text-2xl font-bold">Credential Verification Notice</h1>
        <p className="text-sm text-muted-foreground">{error}</p>
        <Link href="/discover" className="inline-flex rounded-xl bg-primary text-primary-foreground px-5 py-2.5 text-sm font-bold">
          Browse Verified Workers
        </Link>
      </div>
    );
  }

  const { passport, verification, worker, portfolio, reviews } = data;
  const isValidAndActive = verification.validSignature && verification.status === "active";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Manual Passport ID Verifier Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (lookupCode.trim()) router.push(`/verify/${encodeURIComponent(lookupCode.trim())}`);
        }}
        className="flex flex-col sm:flex-row gap-2 rounded-2xl border border-border bg-card p-3 shadow-sm"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <input
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Enter Passport ID (e.g. KS-MH-PUN-000101)"
            className="w-full h-10 rounded-xl border border-input bg-background pl-9 pr-3 text-xs sm:text-sm font-mono"
          />
        </div>
        <button
          type="submit"
          className="h-10 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
        >
          Verify Passport ID
        </button>
      </form>

      {/* Verification Status Banner */}
      <div
        className={`rounded-3xl p-6 text-white shadow-md ${
          isValidAndActive
            ? "bg-gradient-to-r from-emerald-700 to-teal-800"
            : "bg-gradient-to-r from-red-700 to-amber-700"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {isValidAndActive ? (
              <CheckCircle2 className="h-11 w-11 shrink-0" />
            ) : (
              <XCircle className="h-11 w-11 shrink-0" />
            )}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider opacity-90">
                Ed25519 Cryptographic Signature Check
              </div>
              <h1 className="text-2xl font-extrabold">
                {isValidAndActive
                  ? "Valid & Active Work Passport"
                  : `Credential ${verification.status.toUpperCase()}`}
              </h1>
              <p className="text-xs opacity-90 mt-0.5 font-mono">
                ID: {passport.passportCode} • Issuer: {verification.issuer}
              </p>
            </div>
          </div>

          <Link
            href={`/workers/${worker.id}`}
            className="inline-flex items-center gap-2 rounded-xl bg-white text-teal-950 px-4 py-2.5 text-xs font-bold self-start sm:self-center"
          >
            <UserCheck className="h-4 w-4" />
            Open Full Worker Profile
          </Link>
        </div>
      </div>

      {/* Simulated vs Official Government Verification Clarity */}
      <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
        <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold">
            Verification Scope: KAAM-SETU Simulated eKYC &amp; Platform Proof (Not Government UIDAI/Aadhaar)
          </div>
          <p>
            This Ed25519 JWS signature cryptographically proves that KAAM-SETU issued this credential and it has not been tampered with. Identity checks in this demo are simulated and do not represent official government Aadhaar verification.
          </p>
        </div>
      </div>

      {/* Credential Metadata + Worker Summary */}
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-4">
            <img
              src={worker.avatarUrl}
              alt={worker.fullName}
              className="h-16 w-16 rounded-2xl border border-border object-cover"
            />
            <div>
              <h2 className="text-xl font-bold">{worker.fullName}</h2>
              <p className="text-sm font-semibold text-primary">
                {worker.trade} • {worker.experienceYears} years exp
              </p>
              <p className="text-xs text-muted-foreground">
                {worker.locality}, {worker.city}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/50 p-3 text-center text-xs">
            <div>
              <div className="font-extrabold text-lg text-primary">{worker.trustScore}/100</div>
              <div className="text-muted-foreground">Trust Score</div>
            </div>
            <div>
              <div className="font-extrabold text-lg">{worker.completedJobsCount}</div>
              <div className="text-muted-foreground">Confirmed Jobs</div>
            </div>
            <div>
              <div className="font-extrabold text-lg text-saffron-600">{worker.ratingAvg.toFixed(1)}★</div>
              <div className="text-muted-foreground">{reviews.length} Reviews</div>
            </div>
          </div>

          <div>
            <div className="text-xs font-bold uppercase text-muted-foreground mb-1.5">
              Verified Trade Skills
            </div>
            <div className="flex flex-wrap gap-1.5">
              {worker.skills.map((s) => (
                <span key={s} className="rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold">
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Cryptographic Proof Details */}
        <div className="md:col-span-5 rounded-2xl border border-border bg-card p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <FileKey2 className="h-4 w-4 text-primary" />
            <span>Cryptographic Proof Ledger</span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Signature Valid</span>
              <span className="font-bold text-emerald-600">{verification.validSignature ? "TRUE (EdDSA)" : "FALSE"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Credential Status</span>
              <span className="font-bold uppercase">{verification.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Issued Date</span>
              <span>{verification.issuedAt ? new Date(verification.issuedAt).toLocaleDateString("en-IN") : "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Expiry Date</span>
              <span>{verification.expiresAt ? new Date(verification.expiresAt).toLocaleDateString("en-IN") : "-"}</span>
            </div>
            {passport.revokedAt && (
              <div className="text-red-600 font-semibold">
                Revoked: {passport.revocationReason || "Revoked"}
              </div>
            )}
          </div>
          <div className="pt-2">
            <div className="text-[11px] font-semibold text-muted-foreground mb-1">Signed JWT Token</div>
            <pre className="rounded-xl bg-muted p-2.5 text-[10px] font-mono overflow-x-auto max-h-24">
              {passport.credentialJwt}
            </pre>
          </div>
        </div>
      </div>

      {/* Portfolio Evidence Preview */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-base">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <span>Verified Portfolio Evidence ({portfolio.length})</span>
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          {portfolio.map((item) => (
            <div key={item.id} className="rounded-xl border border-border overflow-hidden">
              <img src={item.imageUrl} alt={item.title} className="h-32 w-full object-cover" />
              <div className="p-2.5">
                <div className="font-bold text-xs truncate">{item.title}</div>
                <div className="text-[11px] text-muted-foreground">{item.trade}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
