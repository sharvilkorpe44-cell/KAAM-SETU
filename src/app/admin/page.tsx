"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { FraudAlert, JobPosting, WorkerProfile, WorkPassportRecord } from "@/types/domain";

export default function AdminDashboardPage() {
  const { toast } = useApp();
  const [queue, setQueue] = useState<WorkerProfile[]>([]);
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [passports, setPassports] = useState<WorkPassportRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin");
      if (res.ok) {
        const data = await res.json();
        setQueue(data.verificationQueue || []);
        setAlerts(data.fraudAlerts || []);
        setJobs(data.jobs || []);
        setPassports(data.passports || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleVerifyWorker = async (workerId: string, status: "verified_demo" | "flagged") => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_worker", workerId, status }),
    });
    if (res.ok) {
      toast({ title: `Worker updated to ${status}`, variant: "success" });
      await loadAdmin();
    }
  };

  const handleResolveAlert = async (alertId: string, status: "reviewed" | "dismissed") => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resolve_alert", alertId, status }),
    });
    if (res.ok) {
      toast({ title: `Alert marked ${status}`, variant: "success" });
      await loadAdmin();
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Admin Trust &amp; Safety Console
          </h1>
          <p className="text-sm text-muted-foreground">
            Human-in-the-loop verification queue, fraud review signals, job monitoring &amp; credential oversight.
          </p>
        </div>
        <Link
          href="/impact"
          className="rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-bold self-start"
        >
          View Impact Analytics
        </Link>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Verification Queue</div>
          <div className="text-2xl font-extrabold mt-1">{queue.length}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Open Fraud Signals</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {alerts.filter((a) => a.status === "open").length}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Monitored Jobs</div>
          <div className="text-2xl font-extrabold mt-1">{jobs.length}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Active Ed25519 Passports</div>
          <div className="text-2xl font-extrabold text-primary mt-1">
            {passports.filter((p) => p.status === "active").length}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl bg-muted animate-pulse" />
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Worker Verification Queue */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Worker Verification Queue ({queue.length})
            </h2>
            {queue.length === 0 ? (
              <p className="text-sm text-muted-foreground">All workers in queue have been processed.</p>
            ) : (
              <div className="space-y-3">
                {queue.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <Link href={`/workers/${w.id}`} className="font-bold text-sm hover:underline">
                        {w.fullName}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        {w.trade} • {w.locality}, {w.city} • Trust {w.trustScore}/100
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleVerifyWorker(w.id, "verified_demo")}
                        className="rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Demo eKYC
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerifyWorker(w.id, "flagged")}
                        className="rounded-xl border border-amber-400 text-amber-700 px-3 py-1.5 text-xs font-bold"
                      >
                        Flag
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Fraud Signals (Agent 4) */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div>
              <h2 className="font-bold text-lg flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-saffron-600" />
                AI Fraud &amp; Trust Review Signals ({alerts.length})
              </h2>
              <p className="text-xs text-muted-foreground">
                Signals require human review — never treated as automatic proof of misconduct.
              </p>
            </div>
            <div className="space-y-3">
              {alerts.map((a) => (
                <div key={a.id} className="rounded-xl border border-border p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-bold uppercase text-amber-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {a.severity} • {a.alertType}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase">
                      {a.status}
                    </span>
                  </div>
                  <p className="text-xs text-foreground/90">{a.signalSummary}</p>
                  {a.status === "open" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleResolveAlert(a.id, "reviewed")}
                        className="rounded-lg bg-primary text-primary-foreground px-3 py-1 text-xs font-bold"
                      >
                        Mark Reviewed
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveAlert(a.id, "dismissed")}
                        className="rounded-lg border border-border px-3 py-1 text-xs font-semibold"
                      >
                        Dismiss Signal
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active Job Monitoring */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h2 className="font-bold text-lg flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          Platform Job Monitoring ({jobs.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Job Title</th>
                <th className="py-2 pr-4">Trade</th>
                <th className="py-2 pr-4">Location</th>
                <th className="py-2 pr-4">Indicative Wage</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="py-2.5 pr-4 font-semibold">
                    <Link href={`/jobs/${j.id}`} className="hover:underline">
                      {j.title}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4">{j.trade}</td>
                  <td className="py-2.5 pr-4">{j.locality}, {j.city}</td>
                  <td className="py-2.5 pr-4 font-mono">₹{j.indicativeBudgetMin}–₹{j.indicativeBudgetMax}</td>
                  <td className="py-2.5 uppercase font-bold text-xs">{j.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
