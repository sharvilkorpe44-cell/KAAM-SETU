import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/70 mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 font-bold text-base">
              <span className="h-7 w-7 rounded-lg bg-gradient-to-br from-teal-700 to-saffron-500 text-white inline-flex items-center justify-center text-xs">
                KS
              </span>
              KAAM-SETU V2.0
            </div>
            <p className="text-xs text-muted-foreground mt-1 max-w-md">
              &ldquo;Har Hunar Ki Pehchaan. Har Worker Ko Kaam.&rdquo; — Portable Ed25519 Work Passports,
              Voice-first AI onboarding (Marathi, Hindi, English), and transparent Trust Scores.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 text-xs">
            <Link href="/register" className="text-muted-foreground hover:text-foreground">
              Worker Registration
            </Link>
            <Link href="/worker/voice-onboarding" className="text-muted-foreground hover:text-foreground">
              Voice Onboarding
            </Link>
            <Link href="/worker/passport" className="text-muted-foreground hover:text-foreground">
              Work Passport
            </Link>
            <Link href="/verify/KS-MH-PUN-000101" className="text-muted-foreground hover:text-foreground">
              QR Verification
            </Link>
            <Link href="/discover" className="text-muted-foreground hover:text-foreground">
              Discover Workers
            </Link>
            <Link href="/compare" className="text-muted-foreground hover:text-foreground">
              Compare Workers
            </Link>
            <Link href="/jobs/new" className="text-muted-foreground hover:text-foreground">
              Post a Job
            </Link>
            <Link href="/impact" className="text-muted-foreground hover:text-foreground">
              Impact Analytics
            </Link>
          </div>
        </div>
        <div className="mt-6 pt-4 border-t border-border/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>
            Privacy Notice: Phone numbers stay masked until hiring consent. Simulated eKYC &amp; seeded metrics are clearly labelled and are not official government credentials.
          </span>
          <span>PromptWars × HackAegis × DYPTC</span>
        </div>
      </div>
    </footer>
  );
}
