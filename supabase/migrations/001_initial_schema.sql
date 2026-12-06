-- ============================================================================
-- KAAM-SETU V2.0 — Initial Database Schema (PostgreSQL + PostGIS + pgvector)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('worker', 'customer', 'admin');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE app_language AS ENUM ('en', 'hi', 'mr');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE worker_availability AS ENUM ('available', 'busy', 'offline');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE verification_state AS ENUM ('unverified', 'pending', 'verified_demo', 'flagged');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE pipeline_status AS ENUM (
    'applied', 'shortlisted', 'hired', 'in_progress', 'completed', 'reviewed', 'rejected'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE passport_status AS ENUM ('active', 'revoked', 'expired');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ----------------------------------------------------------------------------
-- Profiles / Users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id UUID UNIQUE,
  full_name TEXT NOT NULL,
  phone_masked TEXT,
  phone_encrypted TEXT,
  role user_role NOT NULL DEFAULT 'worker',
  preferred_language app_language NOT NULL DEFAULT 'en',
  city TEXT NOT NULL DEFAULT 'Pune',
  locality TEXT NOT NULL DEFAULT 'Hadapsar',
  location_consent BOOLEAN NOT NULL DEFAULT false,
  data_consent BOOLEAN NOT NULL DEFAULT true,
  is_seeded BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- Workers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  passport_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  trade TEXT NOT NULL,
  skills TEXT[] NOT NULL DEFAULT '{}',
  experience_years NUMERIC(4,1) NOT NULL DEFAULT 1.0,
  daily_rate_inr INTEGER NOT NULL DEFAULT 750,
  city TEXT NOT NULL DEFAULT 'Pune',
  locality TEXT NOT NULL DEFAULT 'Hadapsar',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 18.5089,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 73.9259,
  location_point GEOGRAPHY(Point, 4326),
  share_live_location BOOLEAN NOT NULL DEFAULT false,
  availability worker_availability NOT NULL DEFAULT 'available',
  bio TEXT NOT NULL DEFAULT '',
  languages TEXT[] NOT NULL DEFAULT ARRAY['hi', 'mr'],
  verification_status verification_state NOT NULL DEFAULT 'pending',
  simulated_ekyc_verified BOOLEAN NOT NULL DEFAULT false,
  trust_score INTEGER NOT NULL DEFAULT 45 CHECK (trust_score >= 0 AND trust_score <= 100),
  trust_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  trust_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  response_rate INTEGER NOT NULL DEFAULT 85 CHECK (response_rate >= 0 AND response_rate <= 100),
  completed_jobs_count INTEGER NOT NULL DEFAULT 0,
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  voice_onboarded BOOLEAN NOT NULL DEFAULT false,
  onboarding_seconds INTEGER,
  privacy_settings JSONB NOT NULL DEFAULT '{"showPhoneAfterHire": true, "showExactLocation": false, "showEarnings": false, "publicPassport": true}'::jsonb,
  skill_embedding VECTOR(768),
  is_seeded BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workers_location ON public.workers USING GIST (location_point);
CREATE INDEX IF NOT EXISTS idx_workers_trade ON public.workers (trade);
CREATE INDEX IF NOT EXISTS idx_workers_city ON public.workers (city);
CREATE INDEX IF NOT EXISTS idx_workers_trust ON public.workers (trust_score DESC);
CREATE INDEX IF NOT EXISTS idx_workers_skills ON public.workers USING GIN (skills);

-- ----------------------------------------------------------------------------
-- Portfolio Evidence
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  trade TEXT NOT NULL,
  detected_skills TEXT[] NOT NULL DEFAULT '{}',
  image_url TEXT NOT NULL,
  image_hash TEXT NOT NULL,
  ai_confidence NUMERIC(4,3) NOT NULL DEFAULT 0.85,
  ai_analyzed BOOLEAN NOT NULL DEFAULT true,
  human_confirmed BOOLEAN NOT NULL DEFAULT false,
  duplicate_flagged BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'verified' CHECK (status IN ('pending', 'verified', 'flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_worker ON public.portfolio_items (worker_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_hash ON public.portfolio_items (image_hash);

-- ----------------------------------------------------------------------------
-- Digital Work Passports (Ed25519 signed JWT credentials)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.work_passports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  passport_code TEXT UNIQUE NOT NULL,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  credential_jwt TEXT NOT NULL,
  public_jwk JSONB NOT NULL,
  issuer TEXT NOT NULL DEFAULT 'did:web:kaam-setu.in',
  status passport_status NOT NULL DEFAULT 'active',
  is_simulated_verification BOOLEAN NOT NULL DEFAULT true,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '365 days'),
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_passports_code ON public.work_passports (passport_code);

-- ----------------------------------------------------------------------------
-- Jobs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  trade TEXT NOT NULL,
  required_skills TEXT[] NOT NULL DEFAULT '{}',
  city TEXT NOT NULL DEFAULT 'Pune',
  locality TEXT NOT NULL DEFAULT 'Hadapsar',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 18.5089,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 73.9259,
  location_point GEOGRAPHY(Point, 4326),
  estimated_duration TEXT NOT NULL DEFAULT '1-2 days',
  indicative_budget_min INTEGER NOT NULL DEFAULT 700,
  indicative_budget_max INTEGER NOT NULL DEFAULT 1200,
  payment_terms TEXT NOT NULL DEFAULT 'Daily milestone or upon completion via UPI/Cash',
  safety_notes TEXT NOT NULL DEFAULT 'Standard PPE recommended; verify site power/water isolation before work.',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  ai_generated BOOLEAN NOT NULL DEFAULT false,
  is_seeded BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_location ON public.jobs USING GIST (location_point);
CREATE INDEX IF NOT EXISTS idx_jobs_trade_status ON public.jobs (trade, status);

-- ----------------------------------------------------------------------------
-- Job Applications & Hiring Pipeline
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  status pipeline_status NOT NULL DEFAULT 'applied',
  match_score INTEGER NOT NULL DEFAULT 75,
  match_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_note TEXT DEFAULT '',
  worker_confirmed_complete BOOLEAN NOT NULL DEFAULT false,
  customer_confirmed_complete BOOLEAN NOT NULL DEFAULT false,
  phone_consent_granted BOOLEAN NOT NULL DEFAULT false,
  fair_agreement_accepted BOOLEAN NOT NULL DEFAULT false,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(job_id, worker_id)
);

-- ----------------------------------------------------------------------------
-- Verified Reviews (only allowed when job_application is completed)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  application_id UUID UNIQUE NOT NULL REFERENCES public.job_applications(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.workers(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  quality_score INTEGER NOT NULL DEFAULT 5 CHECK (quality_score >= 1 AND quality_score <= 5),
  punctuality_score INTEGER NOT NULL DEFAULT 5 CHECK (punctuality_score >= 1 AND punctuality_score <= 5),
  behavior_score INTEGER NOT NULL DEFAULT 5 CHECK (behavior_score >= 1 AND behavior_score <= 5),
  comment TEXT NOT NULL,
  is_verified_hire BOOLEAN NOT NULL DEFAULT true,
  flagged_suspicious BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- Fraud & Trust Review Signals (Human-in-the-loop)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fraud_alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  target_type TEXT NOT NULL CHECK (target_type IN ('worker', 'portfolio', 'review', 'job')),
  target_id UUID NOT NULL,
  worker_id UUID REFERENCES public.workers(id) ON DELETE CASCADE,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
  alert_type TEXT NOT NULL,
  signal_summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'action_taken')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- Notifications & Consent Audit Log
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'pipeline',
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.consent_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL,
  granted BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- PostGIS Distance Helper RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.find_nearby_workers(
  search_lat DOUBLE PRECISION,
  search_lng DOUBLE PRECISION,
  radius_km DOUBLE PRECISION DEFAULT 25.0,
  filter_trade TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  passport_code TEXT,
  full_name TEXT,
  trade TEXT,
  trust_score INTEGER,
  distance_km DOUBLE PRECISION
)
LANGUAGE sql STABLE AS $$
  SELECT
    w.id,
    w.passport_code,
    w.full_name,
    w.trade,
    w.trust_score,
    ROUND((ST_Distance(
      COALESCE(w.location_point, ST_SetSRID(ST_MakePoint(w.longitude, w.latitude), 4326)::geography),
      ST_SetSRID(ST_MakePoint(search_lng, search_lat), 4326)::geography
    ) / 1000.0)::numeric, 2)::double precision AS distance_km
  FROM public.workers w
  WHERE
    (filter_trade IS NULL OR LOWER(w.trade) = LOWER(filter_trade))
    AND ST_DWithin(
      COALESCE(w.location_point, ST_SetSRID(ST_MakePoint(w.longitude, w.latitude), 4326)::geography),
      ST_SetSRID(ST_MakePoint(search_lng, search_lat), 4326)::geography,
      radius_km * 1000.0
    )
  ORDER BY distance_km ASC, w.trust_score DESC;
$$;
