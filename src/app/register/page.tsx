"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Mic,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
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

  const [tab, setTab] = useState<"signin" | "signup_email" | "email_otp" | "worker_signup">("signin");
  const [supabaseLive, setSupabaseLive] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sign In (Email + Password + OAuth)
  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [oauthRole, setOauthRole] = useState<UserRole>("worker");

  // Sign Up (Email + Password + Verification)
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupRole, setSignupRole] = useState<UserRole>("worker");
  const [emailSent, setEmailSent] = useState(false);
  const [emailMode, setEmailMode] = useState<"supabase_password" | "supabase_email" | "demo_simulated" | null>(null);
  const [demoVerifyUrl, setDemoVerifyUrl] = useState<string | null>(null);
  const [emailOtp, setEmailOtp] = useState("");

  // Passwordless Email OTP tab
  const [otpEmail, setOtpEmail] = useState("");
  const [otpEmailRole, setOtpEmailRole] = useState<UserRole>("worker");
  const [otpEmailSent, setOtpEmailSent] = useState(false);
  const [otpEmailMode, setOtpEmailMode] = useState<"supabase_email" | "demo_simulated" | null>(null);
  const [otpEmailVerifyUrl, setOtpEmailVerifyUrl] = useState<string | null>(null);
  const [otpEmailCode, setOtpEmailCode] = useState("");
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);

  // Worker Direct Profile Creation (Email instead of phone)
  const [fullName, setFullName] = useState("");
  const [workerEmail, setWorkerEmail] = useState("");
  const [trade, setTrade] = useState<TradeType>("Electrician");
  const [skillsText, setSkillsText] = useState("MCB Distribution Box, Wiring, Inverter Setup");
  const [experienceYears, setExperienceYears] = useState(5);
  const [dailyRateInr, setDailyRateInr] = useState(900);
  const [preferredWorkType, setPreferredWorkType] = useState<PreferredWorkType>("daily");
  const [selectedLoc, setSelectedLoc] = useState(0);
  const [bio, setBio] = useState("Reliable skilled professional available for residential and commercial work.");
  const [consentChecked, setConsentChecked] = useState(true);
  const [ekycSimulated, setEkycSimulated] = useState(true);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => setSupabaseLive(Boolean(d.supabaseAuthEnabled)))
      .catch(() => setSupabaseLive(false));
  }, []);

  const routeAfterAuth = (role: UserRole) => {
    router.push(
      role === "customer"
        ? "/customer/dashboard"
        : role === "admin"
        ? "/admin"
        : "/worker/dashboard"
    );
  };

  // OAuth Google / GitHub
  const handleOAuth = async (provider: "google" | "github") => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "oauth_start", provider, role: oauthRole }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        toast({ title: "OAuth Failed", description: data.error, variant: "error" });
        return;
      }
      if (data.mode === "demo_simulated") {
        toast({
          title: `Demo ${provider.toUpperCase()} OAuth`,
          description: "Supabase OAuth keys not set — signing in via local OAuth callback fallback.",
        });
      }
      window.location.href = data.url;
    } finally {
      setSubmitting(false);
    }
  };

  // Email + Password Sign In
  const handleEmailPasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "email_password_signin",
          email: signinEmail,
          password: signinPassword,
          role: oauthRole,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Sign In Failed", description: data.error, variant: "error" });
        return;
      }
      await refreshSession();
      toast({
        title: "Signed In!",
        description: `Welcome back, ${data.session.fullName}`,
        variant: "success",
      });
      routeAfterAuth(data.session.role);
    } finally {
      setSubmitting(false);
    }
  };

  // Email + Password Sign Up (triggers Supabase verification email + OTP)
  const handleEmailPasswordSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "email_password_signup",
          email: signupEmail,
          password: signupPassword,
          fullName: signupName,
          role: signupRole,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Sign Up Failed", description: data.error, variant: "error" });
        return;
      }
      if (!data.needsEmailConfirm && data.session) {
        await refreshSession();
        toast({ title: "Account Created & Signed In!", variant: "success" });
        routeAfterAuth(signupRole);
        return;
      }
      setEmailSent(true);
      setEmailMode(data.mode);
      setDemoVerifyUrl(data.demoVerifyUrl || null);
      setEmailOtp(data.mode === "demo_simulated" ? "123456" : "");
      toast({
        title: "Verification Email Sent",
        description: data.message,
        variant: "success",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySignupEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_email_otp",
          email: signupEmail,
          otp: emailOtp,
          role: signupRole,
          fullName: signupName.trim().length >= 2 ? signupName : undefined,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Verification Failed", description: data.error, variant: "error" });
        return;
      }
      await refreshSession();
      toast({
        title: "Email Verified!",
        description: `Signed in as ${data.session.fullName}`,
        variant: "success",
      });
      routeAfterAuth(signupRole);
    } finally {
      setSubmitting(false);
    }
  };

  // Passwordless Email OTP Login
  const handleSendEmailOtp = async () => {
    if (!otpEmail.includes("@")) {
      toast({ title: "Enter a valid email address", variant: "error" });
      return;
    }
    setSendingEmailOtp(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_email_verification",
          email: otpEmail,
          role: otpEmailRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Email OTP Failed", description: data.error, variant: "error" });
        return;
      }
      setOtpEmailSent(true);
      setOtpEmailMode(data.mode);
      setOtpEmailVerifyUrl(data.demoVerifyUrl || null);
      setOtpEmailCode(data.mode === "demo_simulated" ? "123456" : "");
      toast({
        title: data.mode === "supabase_email" ? "Email OTP Sent" : "Demo Email OTP Ready",
        description: data.message,
        variant: "success",
      });
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleVerifyEmailOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_email_otp",
          email: otpEmail,
          otp: otpEmailCode,
          role: otpEmailRole,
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
        title: "Signed In via Email OTP!",
        description: `Logged in as ${data.session.fullName} (${data.session.role})`,
        variant: "success",
      });
      routeAfterAuth(otpEmailRole);
    } finally {
      setSubmitting(false);
    }
  };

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
          email: workerEmail.trim(),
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

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Email Sign In, OAuth &amp; Worker Registration
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Supabase Auth (Google/GitHub OAuth, Email &amp; Password, Email OTP) or{" "}
            <Link href="/worker/voice-onboarding" className="text-primary font-semibold underline">
              60-Second Voice Setup
            </Link>
          </p>
        </div>
        <Link
          href="/worker/voice-onboarding"
          className="inline-flex items-center gap-2 rounded-xl bg-saffron-500 text-white px-4 py-2.5 text-sm font-bold shadow-sm self-start"
        >
          <Mic className="h-4 w-4" />
          Voice Setup
        </Link>
      </div>

      {/* Supabase Auth Live Status Banner */}
      <div className="rounded-2xl border border-border bg-card px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              supabaseLive ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
          <span>
            Supabase Auth Status:{" "}
            <strong>
              {supabaseLive === null
                ? "Checking..."
                : supabaseLive
                ? "Live Supabase Connected (OAuth + Email & Password + Email OTP)"
                : "Local Fallback Mode (add NEXT_PUBLIC_SUPABASE_URL & ANON_KEY in .env.local for live Supabase Auth)"}
            </strong>
          </span>
        </div>
      </div>

      {/* 4-Tab Email-First Auth Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 rounded-2xl border border-border bg-muted p-1 gap-1">
        {[
          { id: "signin", label: "Sign In & OAuth" },
          { id: "signup_email", label: "Email + Password" },
          { id: "email_otp", label: "Email OTP" },
          { id: "worker_signup", label: "New Worker ID" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as typeof tab)}
            className={`rounded-xl py-2.5 px-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SIGN IN (Email+Password + Google/GitHub OAuth) */}
      {tab === "signin" && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Continue with OAuth (Supabase)</h2>
              <select
                aria-label="Account role for OAuth"
                value={oauthRole}
                onChange={(e) => setOauthRole(e.target.value as UserRole)}
                className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                <option value="worker">Role: Worker</option>
                <option value="customer">Role: Customer</option>
                <option value="admin">Role: Admin</option>
              </select>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleOAuth("google")}
                className="h-11 rounded-xl border border-border bg-background hover:bg-muted font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <span className="font-extrabold text-saffron-600">G</span>
                <span>Continue with Google</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleOAuth("github")}
                className="h-11 rounded-xl border border-border bg-background hover:bg-muted font-bold text-sm inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span>Continue with GitHub</span>
              </button>
            </div>
          </div>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="mx-3 text-xs text-muted-foreground uppercase">Or Sign In With Email &amp; Password</span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={handleEmailPasswordSignIn} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-sm">
                <span className="font-semibold">Email *</span>
                <div className="relative">
                  <Mail className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={signinEmail}
                    onChange={(e) => setSigninEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
                  />
                </div>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="font-semibold">Password *</span>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={signinPassword}
                    onChange={(e) => setSigninPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
                  />
                </div>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <LogIn className="h-4 w-4" />
              <span>{submitting ? "Signing In..." : "Sign In with Email & Password"}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: SIGN UP (Email + Password + Email Verification) */}
      {tab === "signup_email" && (
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
          {!emailSent ? (
            <form onSubmit={handleEmailPasswordSignUp} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <label className="space-y-1.5 text-sm">
                  <span className="font-semibold">Full Name *</span>
                  <input
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="e.g. Priya Deshmukh"
                    className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-semibold">Role</span>
                  <select
                    value={signupRole}
                    onChange={(e) => setSignupRole(e.target.value as UserRole)}
                    className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    <option value="worker">Worker</option>
                    <option value="customer">Customer</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-semibold">Email Address *</span>
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-semibold">Password (min 6 chars) *</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full h-11 rounded-xl border border-input bg-background px-3.5 text-sm"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-bold text-sm"
              >
                {submitting ? "Creating Account..." : "Sign Up & Send Verification Email"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifySignupEmailOtp} className="space-y-4">
              {emailMode !== "demo_simulated" ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                  Verification email sent to <strong>{signupEmail}</strong>. Click the confirmation link in your inbox, or enter the 6-digit token below.
                </div>
              ) : (
                demoVerifyUrl && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-3 text-xs space-y-1.5">
                    <div>
                      Local fallback active — use code <strong className="font-mono">123456</strong> or click the simulated confirmation link:
                    </div>
                    <a href={demoVerifyUrl} className="inline-block font-bold text-primary underline">
                      Confirm Email Link for {signupEmail} →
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
                  onClick={() => setEmailSent(false)}
                  className="h-11 px-4 rounded-xl border border-border text-xs font-bold"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{submitting ? "Verifying..." : "Verify Email Code & Continue"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: PASSWORDLESS EMAIL OTP */}
      {tab === "email_otp" && (
        <form onSubmit={handleVerifyEmailOtpLogin} className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
          <div className="rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 p-3.5 text-xs text-teal-900 dark:text-teal-200 flex items-start gap-2">
            <Mail className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Passwordless Email OTP &amp; Magic Link via Supabase Auth (`signInWithOtp`). Falls back to Demo code <strong className="font-mono">123456</strong> when Supabase keys are not set.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Role</span>
              <select
                value={otpEmailRole}
                onChange={(e) => setOtpEmailRole(e.target.value as UserRole)}
                className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="worker">Worker</option>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-semibold">Email Address *</span>
              <div className="relative">
                <Mail className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                <input
                  type="email"
                  required
                  value={otpEmail}
                  onChange={(e) => setOtpEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
                />
              </div>
            </label>
          </div>

          {!otpEmailSent ? (
            <button
              type="button"
              disabled={sendingEmailOtp}
              onClick={handleSendEmailOtp}
              className="w-full h-11 rounded-xl bg-secondary text-secondary-foreground font-bold text-sm disabled:opacity-60"
            >
              {sendingEmailOtp ? "Sending Email OTP..." : "Send Email Verification OTP"}
            </button>
          ) : (
            <div className="space-y-4">
              {otpEmailMode === "demo_simulated" && otpEmailVerifyUrl && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-3 text-xs space-y-1">
                  <div>Demo Email OTP ready (code <strong className="font-mono">123456</strong>):</div>
                  <a href={otpEmailVerifyUrl} className="inline-block font-bold text-primary underline">
                    Or click simulated email login link →
                  </a>
                </div>
              )}

              <label className="block space-y-1.5 text-sm">
                <span className="font-semibold">Enter 6-Digit Email OTP</span>
                <div className="relative">
                  <KeyRound className="h-4 w-4 absolute left-3 top-3.5 text-muted-foreground" />
                  <input
                    required
                    value={otpEmailCode}
                    onChange={(e) => setOtpEmailCode(e.target.value)}
                    placeholder="Enter 6-digit code"
                    className="w-full h-11 rounded-xl border border-input bg-background pl-9 pr-3 text-sm font-mono tracking-widest"
                  />
                </div>
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sendingEmailOtp}
                  onClick={handleSendEmailOtp}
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
                  <span>{submitting ? "Verifying..." : "Verify Email OTP & Sign In"}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {/* TAB 4: NEW WORKER PROFILE (Email instead of phone) */}
      {tab === "worker_signup" && (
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
              <span className="font-semibold">Email Address (Masked publicly) *</span>
              <input
                type="email"
                required
                value={workerEmail}
                onChange={(e) => setWorkerEmail(e.target.value)}
                placeholder="rahul@example.com"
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
              I consent to KAAM-SETU storing my work profile and issuing a signed QR Work Passport. My email stays masked until I accept a job hire.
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
      )}
    </div>
  );
}
