# KAAM-SETU V2.0 — Architecture, Pitch & Demonstration Deliverables

## 1. Executive Summary
India has hundreds of millions of skilled informal workers whose real-world craftsmanship remains invisible online. **KAAM-SETU V2.0** transforms every skilled worker into a digitally discoverable professional built around three pillars:
- **Identity**: Permanent ID (`KS-MH-PUN-000101`) + Ed25519 signed QR Work Passport.
- **Evidence**: 60-second multilingual Voice AI + Photo-to-Portfolio Visual AI.
- **Reputation**: Transparent 0–100 Trust Score + dual-confirmed job completion & verified reviews.

---

## 2. System Architecture Diagram (Mermaid)

```mermaid
flowchart TD
    W["Worker Mobile PWA (Marathi / Hindi / English)"] -->|"Voice / Photo / 1-Tap Apply"| API["Next.js 15 App Router API & Server Actions"]
    C["Customer Web / Mobile"] -->|"Natural Language Search & Hiring"| API
    V["Public QR Verifier (/verify/id)"] -->|"Verify Ed25519 JWS"| API
    W -->|"Offline Actions"| IDB["IndexedDB + Service Worker"]
    IDB -->|"Auto Sync on Reconnect"| API

    API --> AI["Modular AI Layer (Gemini API + Fallbacks)"]
    AI --> A1["Agent 1: Voice Onboarding"]
    AI --> A2["Agent 2: Visual Skill AI"]
    AI --> A3["Agent 3: Explainable Matcher"]
    AI --> A4["Agent 4: Fraud Signal Detector"]
    AI --> A5["Agent 5: Smart Job Assistant"]
    AI --> A6["Agent 6: Work Resume PDF"]
    AI --> A7["Agent 7: Fair Employment Brief"]

    API --> CRYPTO["Ed25519 Passport Engine (jose + qrcode)"]
    API --> TRUST["Transparent Trust Score Engine (0-100)"]
    API --> DB["Supabase PostgreSQL + PostGIS + pgvector + RLS / Local Store"]
```

---

## 3. Two-Minute Live Hackathon Demonstration Script

1. **0:00–0:15 — Landing Page (`/`)**: Introduce *"Har Hunar Ki Pehchaan. Har Worker Ko Kaam"* and the 3 pillars (Identity, Evidence, Reputation).
2. **0:15–0:35 — Marathi Voice Onboarding (`/worker/voice-onboarding`)**: Select Marathi sample *"माझं नाव राहुल आहे. मला ५ वर्षांचा इलेक्ट्रिशियन कामाचा अनुभव आहे."* → click **Convert Voice to Worker Profile** → play Read-Aloud Confirmation → click **Confirm Profile & Generate QR Work Passport**.
3. **0:35–0:55 — Photo-to-Portfolio (`/worker/portfolio`)**: Select sample Electrical MCB Panel photo → click **Analyze Photo with Visual AI** → check confirmation box → **Save Confirmed Evidence** and show Trust Score rising immediately.
4. **0:55–1:15 — Portable QR Work Passport (`/worker/passport` → `/verify/[id]`)**: Show Ed25519 QR card → click **Open Live Verifier** → highlight `Valid & Active Work Passport` cryptographic check and clear simulated eKYC boundary.
5. **1:15–1:35 — Discovery & Explainable Matching (`/discover?trade=Plumber&location=Hadapsar`)**: Show Leaflet map + **Ramesh Jadhav (97% Match)** with bulleted match reasons and verified portfolio thumbnails.
6. **1:35–1:50 — Smart Job, Hire, Complete & Review (`/jobs/new` → `/pipeline`)**: Convert *"I need a plumber to repair a leaking bathroom pipe near Hadapsar"* → publish → hire → open **Fair Employment Agreement** → **Confirm Completed** → submit **Verified Review** → show updated Trust Score.
7. **1:50–2:00 — Impact Analytics (`/impact`)**: Highlight separation of Seeded Baseline vs Live Session Metrics and close with:  
   **"India has millions of skilled workers. KAAM-SETU makes every skill visible, every achievement verifiable, and every worker discoverable."**

---

## 4. Five-Slide Investor / Judging Pitch

- **Slide 1 — The Problem**: Over 400M informal workers rely on word-of-mouth with zero portable proof of skill, while households struggle with trust, safety, and transparent pricing.
- **Slide 2 — The Solution (KAAM-SETU)**: Voice-first onboarding in local languages + Photo-to-Portfolio AI + Ed25519 QR Work Passport + Explainable 6-factor Trust Score.
- **Slide 3 — Why Now & Technical Moat**: Low-cost Androids + UPI + Gemini multimodal AI + open cryptographic credentials (`EdDSA`) + offline-first PWA architecture.
- **Slide 4 — Fair & Responsible AI**: No Aadhaar storage in demo, human confirmation on every AI portfolio suggestion, non-punitive fraud review signals, and Fair Access Guarantee (low scores never block job applications).
- **Slide 5 — Go-to-Market & Impact**: Hyperlocal city-cluster launch (Pune Hadapsar/Kothrud → Mumbai → Bengaluru) partnering with RWAs, hardware stores, and skill NGOs.

---

## 5. Known Limitations & Future Roadmap

- **Current Demo Boundaries**: eKYC and OTP use simulated flows when external Aadhaar/UIDAI or SMS gateways are unconfigured; wage ranges are indicative benchmarks; local `.kaam-setu-data/store.json` persists data when Supabase keys are omitted.
- **Roadmap**:
  1. DigiLocker / official skill-council verifiable credential (VC) federation.
  2. UPI escrow milestone payouts and micro-accident insurance integration.
  3. Native regional speech-to-speech telephony (IVR) for feature-phone workers.
