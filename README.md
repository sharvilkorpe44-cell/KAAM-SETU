# KAAM-SETU V2.0 — AI-Powered Workforce Ecosystem

> **"Har Hunar Ki Pehchaan. Har Worker Ko Kaam."**  
> Digital identity, verifiable skill evidence, transparent Trust Scores, and hyperlocal employment for India's skilled workforce.

---

## Core Capabilities

- **60-Second Multilingual Voice Onboarding** (Marathi, Hindi, English) — AI Agent 1 extracts trade, skills, experience, locality, and reads back a confirmation summary.
- **Photo-to-Portfolio Visual AI** — AI Agent 2 analyzes work photos, suggests trade & skills, checks SHA-256 duplicate hashes, and requires human confirmation.
- **Ed25519 Signed Digital Work Passport & QR Verification** (`/verify/[id]`) — Cryptographic JWS/JWT credentials signed with `jose`, with worker-controlled visibility and revocation.
- **Transparent 0–100 Trust Score** — 6 weighted components (Identity 20, Portfolio 20, Completed Jobs 25, Ratings 20, Completeness 5, Response Rate 10) with Fair Access Guarantee.
- **Explainable Hyperlocal Job Matching** — OpenStreetMap + Leaflet discovery with privacy-aware neighborhood pins and SQL-weighted fallback.
- **Real-Time Hiring Pipeline & Fair Employment Assistant** — `Applied → Shortlisted → Hired → In Progress → Completed → Reviewed` with dual completion confirmation and verified reviews.
- **Offline-First Installable PWA** — Web App Manifest, Service Worker, IndexedDB offline action queue, Low-Bandwidth Lite Mode, and Dark Mode.

---

## Quick Start (Zero-Config Demo Mode)

The application works immediately out-of-the-box using persistent local storage (`.kaam-setu-data/store.json`) and deterministic AI fallbacks, and automatically upgrades to live Supabase + Gemini API when environment variables are provided.

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template (optional for zero-config demo)
cp .env.example .env.local

# 3. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification Commands

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit & integration suite
npm run build       # Production Next.js 15 build
npm run test:e2e    # Playwright end-to-end flow (requires Playwright browsers)
```

---

## Live Supabase & Vercel Deployment

### 1. Supabase Setup
1. Create a new Supabase project.
2. Open the **SQL Editor** and run in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/seed.sql`
3. Enable Phone OTP or Magic Link in **Authentication → Providers**.
4. Copy Project URL, Anon Key, and Service Role Key.

### 2. Vercel Deployment
1. Push repository to GitHub and import into Vercel.
2. Add environment variables from `.env.example`:
   - `NEXT_PUBLIC_APP_URL` (your Vercel URL)
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY` (server-side only)
   - `PASSPORT_PRIVATE_JWK`, `PASSPORT_PUBLIC_JWK`, `SESSION_SECRET`
3. Deploy with default Next.js build command (`npm run build`).

---

## Browser Compatibility Matrix

| Browser / Platform | Core UI & QR | Voice Mic (`SpeechRecognition`) | PWA Install & Offline Queue | Leaflet Maps |
|---|---|---|---|---|
| Chrome 120+ (Android / Desktop) | Full | Full (`mr-IN`, `hi-IN`, `en-IN`) | Full (Manifest + SW + Sync) | Full |
| Edge 120+ (Windows) | Full | Full | Full | Full |
| Safari 17+ (iOS / macOS) | Full | Partial (Fallback text/samples ready) | Add to Home Screen + IndexedDB | Full |
| Firefox 125+ | Full | Fallback transcript & samples | IndexedDB + Service Worker | Full |
