"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Compass,
  FileText,
  Mic,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import type { WorkerProfile } from "@/types/domain";

export default function LandingPage() {
  const t = useTranslations();
  const [featuredWorkers, setFeaturedWorkers] = useState<WorkerProfile[]>([]);

  useEffect(() => {
    fetch("/api/workers?location=Hadapsar")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.workers)) {
          setFeaturedWorkers(d.workers.slice(0, 3).map((m: { worker: WorkerProfile }) => m.worker));
        }
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-16 pb-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-br from-teal-950 via-teal-900 to-teal-800 text-white">
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-saffron-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 relative z-10">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-saffron-200">
                <Sparkles className="h-3.5 w-3.5 text-saffron-400" />
                <span>{t("brand.badge")}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                {t("hero.title")}
              </h1>

              <p className="text-base sm:text-lg text-teal-100/90 max-w-2xl leading-relaxed">
                {t("hero.subtitle")}
              </p>

              <p className="text-sm font-semibold text-saffron-300 tracking-wide">
                &ldquo;{t("brand.tagline")}&rdquo;
              </p>

              {/* Touch-friendly Primary CTAs */}
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Link
                  href="/worker/voice-onboarding"
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-saffron-500 hover:bg-saffron-600 text-white font-bold px-6 py-4 text-base shadow-lg shadow-saffron-950/30 transition-colors"
                >
                  <Mic className="h-5 w-5" />
                  <span>{t("hero.ctaWorker")}</span>
                </Link>

                <Link
                  href="/discover"
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-white text-teal-950 hover:bg-teal-50 font-bold px-6 py-4 text-base shadow-md transition-colors"
                >
                  <Compass className="h-5 w-5 text-teal-700" />
                  <span>{t("hero.ctaCustomer")}</span>
                </Link>

                <Link
                  href="/verify/KS-MH-PUN-000101"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/30 bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-4 text-sm transition-colors"
                >
                  <QrCode className="h-4 w-4" />
                  <span>{t("hero.ctaPassport")}</span>
                </Link>
              </div>
            </motion.div>

            {/* Interactive Digital Work Passport Preview Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="rounded-3xl bg-white text-slate-900 p-6 shadow-2xl border border-teal-200/40 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                      Ed25519 Signed Work Passport
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-900">
                      KS-MH-PUN-000101
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[11px] font-bold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified Demo
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-teal-700 to-saffron-500 text-white flex items-center justify-center font-bold text-xl shrink-0">
                    RJ
                  </div>
                  <div>
                    <div className="font-bold text-lg text-slate-900">Ramesh Jadhav</div>
                    <div className="text-sm font-semibold text-teal-700">
                      Master Plumber • 8 yrs exp
                    </div>
                    <div className="text-xs text-slate-500">Hadapsar, Pune • Marathi / Hindi / EN</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center">
                  <div>
                    <div className="text-lg font-extrabold text-teal-700">95/100</div>
                    <div className="text-[11px] text-slate-500">Trust Score</div>
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-saffron-600">4.9★</div>
                    <div className="text-[11px] text-slate-500">6 Reviews</div>
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-slate-900">6 Jobs</div>
                    <div className="text-[11px] text-slate-500">Confirmed</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] text-slate-500 max-w-[210px]">
                    Portable cryptographic proof of skills, portfolio photos &amp; verified hires.
                  </div>
                  <Link
                    href="/verify/KS-MH-PUN-000101"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 text-white px-3.5 py-2 text-xs font-semibold hover:bg-teal-800"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    Verify Live
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Built Around Three Trust Pillars
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground mt-2">
            A worker&apos;s skill is not merely claimed. It is demonstrated, evaluated, verified, and made portable.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              title: t("pillars.identity"),
              desc: "Permanent digital ID (KS-MH-PUN-000101) with Ed25519 signed Work Passport, QR verification, and worker-controlled privacy toggles.",
              icon: ShieldCheck,
              href: "/worker/passport",
              cta: "Open Work Passport",
            },
            {
              title: t("pillars.evidence"),
              desc: "60-second voice onboarding in Marathi/Hindi/English plus Gemini Visual AI turning site work photos into structured portfolio proof.",
              icon: Camera,
              href: "/worker/portfolio",
              cta: "Try Photo-to-Portfolio",
            },
            {
              title: t("pillars.reputation"),
              desc: "Transparent 0–100 Trust Score with 6 explained weights, dual-confirmed job completion, and verified customer reviews.",
              icon: Award,
              href: "/pipeline",
              cta: "Explore Hiring Pipeline",
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="h-12 w-12 rounded-2xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center mb-4">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-bold text-lg">{pillar.title}</h3>
                  <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
                <Link
                  href={pillar.href}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  <span>{pillar.cta}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Local Workers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Verified Workers Near Hadapsar, Pune
            </h2>
            <p className="text-sm text-muted-foreground">
              Explore live seeded profiles with Trust Scores, Work Passports, and verified portfolios.
            </p>
          </div>
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold"
          >
            <Users className="h-4 w-4" />
            Browse All 20+ Workers
          </Link>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {featuredWorkers.map((w) => (
            <Link
              key={w.id}
              href={`/workers/${w.id}`}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm hover:border-primary/50 transition-all space-y-4"
            >
              <div className="flex items-center gap-3.5">
                <img
                  src={w.avatarUrl}
                  alt={w.fullName}
                  className="h-14 w-14 rounded-2xl object-cover border border-border"
                />
                <div className="min-w-0">
                  <div className="font-bold text-base truncate">{w.fullName}</div>
                  <div className="text-xs font-semibold text-primary">
                    {w.trade} • {w.experienceYears} yrs
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {w.locality}, {w.city}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {w.skills.slice(0, 3).map((sk) => (
                  <span
                    key={sk}
                    className="rounded-lg bg-muted px-2 py-0.5 text-[11px] font-medium"
                  >
                    {sk}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border text-xs">
                <span className="font-bold text-teal-700 dark:text-teal-300">
                  Trust {w.trustScore}/100
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-saffron-600">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {w.ratingAvg.toFixed(1)} ({w.ratingCount})
                </span>
                <span className="font-mono text-muted-foreground">₹{w.dailyRateInr}/day</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Quick Access to All Ecosystem Modules */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm">
          <h2 className="text-xl font-bold mb-4">Complete 17-Screen Workforce Ecosystem</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            {[
              { href: "/register", label: "OTP Registration", icon: ShieldCheck },
              { href: "/worker/voice-onboarding", label: "Marathi Voice AI", icon: Mic },
              { href: "/worker/portfolio", label: "Photo-to-Portfolio", icon: Camera },
              { href: "/worker/passport", label: "QR Work Passport", icon: QrCode },
              { href: "/jobs/new", label: "Smart Job Assistant", icon: Sparkles },
              { href: "/compare", label: "Compare Workers", icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-center text-center gap-2 rounded-2xl border border-border bg-muted/40 hover:bg-accent p-4 font-semibold transition-colors"
                >
                  <Icon className="h-5 w-5 text-primary" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
