"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Mail, Mic, Phone, ShieldAlert, ShieldCheck, UserPlus } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { INDIA_LOCATIONS } from "@/lib/geo";
import type { PreferredWorkType, TradeType, UserRole } from "@/types/domain";

const TRADES: TradeType[] = [
  "Electrician",
  "Plumber",
  "Mason",
  "Carpenter",
  "Painter",
  "Welder",
  "Tile Setter",
  "AC Technician",
  "General Construction",
];

export default function RegisterPage() {
  const router = useRouter();
  const { language, refreshSession, toast } = useApp();

  const [tab, setTab] = useState<"worker_signup" | "otp_login" | "email_verify">("worker_signup");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("9823011223");
  const [trade, setTrade] = useState<TradeType>("Electrician");
  const [skillsText, setSkillsText] = useState("MCB Distribution Box, Wiring, Inverter Setup");
  const [experienceYears, setExperienceYears] = useState(5);
  const [dailyRateInr, setDailyRateInr] = useState(900);
  const [preferredWorkType, setPreferredWorkType] = useState<PreferredWorkType>("daily");
  const [selectedLoc, setSelectedLoc] = useState(0);
  const [bio, setBio] = useState("Reliable skilled professional available for residential and commercial work.");
  const [consentChecked, setConsentChecked] = useState(true);
  const [ekycSimulated, setEkycSimulated] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // OTP Login state
  const [otpPhone, setOtpPhone] = useState("9823011223");
  const [otpSent, setOtpSent] = useState(false);
  const [otpMode, setOtpMode] = useState<"supabase_sms" | "demo_simulated" | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpRole, setOtpRole] = useState<UserRole>("worker");
  const [sendingOtp, setSendingOtp] = useState(false);

  const handleWorkerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consentChecked) {
      toast({ title: "Consent required", description: "Please accept data & privacy terms.", variant: "error" });
      return;
    }
    setSubmitting(true);
    try {
      const loc = INDIA_LOCATIONS[selectedLoc] || INDIA_LOCATIONS[0];
      const res = await fetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim() || "Rahul Patil",
          phone,
          trade,
          skills: skillsText.split(",").map((s) => s.trim()).filter(Boolean),
          experienceYears: Number(experienceYears),
          dailyRateInr: Number(dailyRateInr),
          preferredWorkType,
          city: loc.city,
          locality: loc.locality,
          bio,
          languages: [language, "hi"],
          simulatedEkycVerified: ekycSimulated,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Registration error", description: data.error, variant: "error" });
        return;
      }
      await refreshSession();
      toast({
        title: "Work Passport Issued!",
        description: `Created ${data.worker.passportCode} for ${data.worker.fullName}`,
        variant: "success",
      });
      router.push(`/worker/passport?code=${data.worker.passportCode}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    setSendingOtp(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_otp", phone: otpPhone }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "OTP Dispatch Failed", description: data.error, variant: "error" });
        return;
      }
      setOtpSent(true);
      setOtpMode(data.mode);
      if (data.mode === "demo_simulated") {
        setOtpCode("123456");
      } else {
        setOtpCode("");
      }
      toast({
        title: data.mode === "supabase_sms" ? "SMS OTP Sent" : "Demo OTP Ready",
        description: data.message,
        variant: "success",
      });
    } finally {
      setSendingOtp(false);
    }
  };

  // Email Verification state
  const [emailAddr, setEmailAddr] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailRole, setEmailRole] = useState<UserRole>("worker");
  const [emailName, setEmailName] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [emailMode, setEmailMode] = useState<"supabase_email" | "demo_simulated" | null>(null);
  const [demoVerifyUrl, setDemoVerifyUrl] = useState<string | null>(null);
  const [emailOtp, setEmailOtp] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  const handleSendEmailVerification = async () => {
    if (!emailAddr.includes("@")) {
      toast({ title: "Enter a valid email address", variant: "error" });
      return;
    }
    setSendingEmail(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_email_verification",
          email: emailAddr,
          password: emailPassword.trim().length >= 6 ? emailPassword : undefined,
          role: emailRole,
          fullName: emailName.trim().length >= 2 ? emailName : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Email Verification Error", description: data.error, variant: "error" });
        return;
      }
      setEmailSent(true);
      setEmailMode(data.mode);
      setDemoVerifyUrl(data.demoVerifyUrl || null);
      setEmailOtp(data.mode === "demo_simulated" ? "123456" : "");
      toast({
        title: data.mode === "supabase_email" ? "Verification Email Sent" : "Demo Email Verification Ready",
        description: data.message,
        variant: "success",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_email_otp",
          email: emailAddr,
          otp: emailOtp,
          role: emailRole,
          fullName: emailName.trim().length >= 2 ? emailName : undefined,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Email OTP Failed", description: data.error, variant: "error" });
        return;
      }
      await refreshSession();
      toast({
        title:
          data.authMode === "supabase_email"
            ? "Email Verified via Supabase!"
            : "Email Verified (Demo Mode)",
        description: `Signed in as ${data.session.fullName}`,
        variant: "success",
      });
      router.push(
        emailRole === "customer" ? "/customer/dashboard" : emailRole === "admin" ? "/admin" : "/worker/dashboard"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login_otp",
          phone: otpPhone,
          otp: otpCode,
          role: otpRole,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "OTP failed", description: data.error, variant: "error" });
        return;
      }
      await refreshSession();
      toast({
        title:
          data.authMode === "supabase_sms"
            ? "Verified via Supabase SMS OTP"
            : "Signed in via Demo OTP",
        description: `Logged in as ${data.session.fullName} (${data.session.role})`,
        variant: "success",
      });
      router.push(otpRole === "customer" ? "/customer/dashboard" : otpRole === "admin" ? "/admin" : "/worker/dashboard");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Worker Registration &amp; OTP Access
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Minimal typing required. Prefer speaking?{" "}
            <Link href="/worker/voice-onboarding" className="text-primary font-semibold underline">
              Use 60-Second Voice Onboarding
            </Link>
          </p>
        </div>
        <Link
          href="/worker/voice-onboarding"
          className="inline-flex items-center gap-2 rounded-xl bg-saffron-500 text-white px-4 py-2.5 text-sm font-bold shadow-sm"
        >
          <Mic className="h-4 w-4" />
          Voice Setup
        </Link>
      </div>

      {/* Mode Switch Tabs */}
      <div className="grid grid-cols-3 rounded-2xl border border-border bg-muted p-1 gap-1">
        <button
          type="button"
          onClick={() => setTab("worker_signup")}
          className={`rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition-colors ${
            tab === "worker_signup" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
          }`}
        >
          New Worker Profile
        </button>
        <button
          type="button"
          onClick={() => setTab("email_verify")}
          className={`rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition-colors ${
            tab === "email_verify" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
          }`}
        >
          Email Verification (Supabase)
        </button>
        <button
          type="button"
          onClick={() => setTab("otp_login")}
          className={`rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition-colors ${
            tab === "otp_login" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
          }`}
        >
          Phone OTP Sign-In
        </button>
      </div>

      {tab === "worker_signup" ? (
        <form onSubmit={handleWorkerRegister} className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Full Name *</span>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rahul Patil"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Mobile Number (Masked publicly) *</span>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Primary Trade</span>
              <select
                value={trade}
                onChange={(e) => setTrade(e.target.value as TradeType)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                {TRADES.map((tr) => (
                  <option key={tr} value={tr}>{tr}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Experience (Years)</span>
              <input
                type="number"
                min={0.5}
                max={45}
                step={0.5}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Indicative Daily Rate (₹)</span>
              <input
                type="number"
                min={300}
                max={5000}
                value={dailyRateInr}
                onChange={(e) => setDailyRateInr(Number(e.target.value))}
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Area / Locality</span>
              <select
                value={selectedLoc}
                onChange={(e) => setSelectedLoc(Number(e.target.value))}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                {INDIA_LOCATIONS.map((loc, idx) => (
                  <option key={`${loc.city}-${loc.locality}`} value={idx}>
                    {loc.locality}, {loc.city}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Preferred Work Type</span>
              <select
                value={preferredWorkType}
                onChange={(e) => setPreferredWorkType(e.target.value as PreferredWorkType)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="daily">Daily Wage</option>
                <option value="contract">Fixed Contract</option>
                <option value="hourly">Hourly / Call-Out</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Key Skills (comma-separated)</span>
              <input
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
          </div>

          <label className="block space-y-1.5 text-sm">
            <span className="font-semibold">Short Work Summary</span>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-input bg-background p-3 text-sm"
            />
          </label>

          {/* Simulated eKYC notice (no Aadhaar stored) */}
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4" />
              <span>Privacy &amp; Simulated eKYC Notice</span>
            </div>
            <p className="text-amber-800 dark:text-amber-300">
              KAAM-SETU demo never collects or stores Aadhaar numbers or government ID images. Checking below performs a simulated demo identity check clearly marked on your Work Passport.
            </p>
            <label className="flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={ekycSimulated}
                onChange={(e) => setEkycSimulated(e.target.checked)}
                className="h-4 w-4 rounded"
              />
              <span>Complete simulated eKYC demo check (+16 Trust Score points)</span>
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="h-4 w-4 mt-0.5 rounded"
            />
            <span>
              I consent to KAAM-SETU storing my work profile and issuing a signed QR Work Passport. My phone number stays masked until I accept a job hire.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-bold text-base inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60"
          >
            <UserPlus className="h-5 w-5" />
            <span>{submitting ? "Creating Passport..." : "Create Worker Profile & Issue Work Passport"}</span>
          </button>
        </form>
      ) : tab === "email_verify" ? (
        <form onSubmit={handleVerifyEmailOtp} className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div className="rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 p-3.5 text-xs text-teal-900 dark:text-teal-200 flex items-start gap-2">
            <Mail className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Supabase Email Verification: sends a verification link (<code className="font-mono">/auth/callback</code>) and 6-digit Email OTP via Supabase Auth when configured, or falls back to Demo code <strong className="font-mono">123456</strong> locally.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Email Address *</span>
              <div className="relative">
                <Mail className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                <input
                  type="email"
                  required
                  value={emailAddr}
                  onChange={(e) => setEmailAddr(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
                />
              </div>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Role</span>
              <select
                value={emailRole}
                onChange={(e) => setEmailRole(e.target.value as UserRole)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="worker">Worker</option>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Full Name (Optional)</span>
              <input
                value={emailName}
                onChange={(e) => setEmailName(e.target.value)}
                placeholder="e.g. Rahul Patil"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Password (Optional for Signup)</span>
              <input
                type="password"
                minLength={6}
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
                placeholder="Leave blank for passwordless OTP/Link"
                className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
              />
            </label>
          </div>

          {!emailSent ? (
            <button
              type="button"
              disabled={sendingEmail}
              onClick={handleSendEmailVerification}
              className="w-full h-11 rounded-xl bg-secondary text-secondary-foreground font-bold text-sm disabled:opacity-60"
            >
              {sendingEmail ? "Sending Verification Email..." : "Send Verification Email / OTP"}
            </button>
          ) : (
            <div className="space-y-4">
              {emailMode === "supabase_email" ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                  Check <strong>{emailAddr}</strong> and click the verification link, or enter the 6-digit token from the email below.
                </div>
              ) : (
                demoVerifyUrl && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-3 text-xs space-y-1.5">
                    <div>Supabase env keys are not set — Demo verification link &amp; code <strong className="font-mono">123456</strong> ready:</div>
                    <a href={demoVerifyUrl} className="inline-block font-bold text-primary underline">
                      Simulate Clicking Verification Email Link →
                    </a>
                  </div>
                )
              )}

              <label className="block space-y-1.5 text-sm">
                <span className="font-semibold">Enter 6-Digit Email Verification Code</span>
                <div className="relative">
                  <KeyRound className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                  <input
                    required
                    value={emailOtp}
                    onChange={(e) => setEmailOtp(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm font-mono tracking-widest"
                  />
                </div>
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={handleSendEmailVerification}
                  className="h-12 px-4 rounded-xl border border-border text-xs font-bold"
                >
                  Resend Email
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-12 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{submitting ? "Verifying Email..." : "Verify Email Code & Continue"}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleOtpLogin} className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div className="rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 p-3.5 text-xs text-teal-900 dark:text-teal-200 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Phone OTP Authentication: dispatches real SMS OTP via Supabase Auth (`signInWithOtp` / `verifyOtp`) when Supabase SMS keys are configured, or falls back to Demo OTP <strong className="font-mono">123456</strong> locally.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Role</span>
              <select
                value={otpRole}
                onChange={(e) => setOtpRole(e.target.value as UserRole)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="worker">Worker (Ramesh Jadhav)</option>
                <option value="customer">Customer (Ananya Deshmukh)</option>
                <option value="admin">Admin (Trust Ops)</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Mobile Number</span>
              <div className="relative">
                <Phone className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                <input
                  value={otpPhone}
                  onChange={(e) => setOtpPhone(e.target.value)}
                  className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
                />
              </div>
            </label>
          </div>

          {!otpSent ? (
            <button
              type="button"
              disabled={sendingOtp}
              onClick={handleSendOtp}
              className="w-full h-11 rounded-xl bg-secondary text-secondary-foreground font-bold text-sm disabled:opacity-60"
            >
              {sendingOtp ? "Sending OTP..." : "Send Verification OTP"}
            </button>
          ) : (
            <div className="space-y-4">
              <label className="block space-y-1.5 text-sm">
                <span className="font-semibold">
                  {otpMode === "supabase_sms"
                    ? "Enter 6-Digit SMS OTP Received on Your Phone"
                    : "Enter 6-Digit OTP (Demo Fallback: 123456)"}
                </span>
                <div className="relative">
                  <KeyRound className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                  <input
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm font-mono tracking-widest"
                  />
                </div>
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sendingOtp}
                  onClick={handleSendOtp}
                  className="h-12 px-4 rounded-xl border border-border text-xs font-bold"
                >
                  Resend OTP
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-12 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{submitting ? "Verifying..." : "Verify OTP & Continue"}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
