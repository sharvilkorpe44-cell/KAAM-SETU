-- ============================================================================
-- KAAM-SETU V2.0 — Seed Data SQL (Matches src/lib/seed-data.ts)
-- Run after 001_initial_schema.sql and 002_rls_policies.sql
-- ============================================================================

INSERT INTO public.profiles (id, full_name, phone_masked, role, preferred_language, city, locality, location_consent, data_consent, is_seeded)
VALUES
  ('00000000-0000-4000-8000-000000000101', 'Ananya Deshmukh', '+91 98230 •••41', 'customer', 'en', 'Pune', 'Hadapsar', true, true, true),
  ('00000000-0000-4000-8000-000000000102', 'Vikramaditya Kulkarni', '+91 98192 •••78', 'customer', 'mr', 'Mumbai', 'Andheri West', true, true, true),
  ('00000000-0000-4000-8000-000000000103', 'Meera Nair', '+91 98450 •••19', 'customer', 'en', 'Bengaluru', 'Indiranagar', true, true, true),
  ('00000000-0000-4000-8000-000000000901', 'KaamSetu Trust Ops', '+91 90000 •••01', 'admin', 'en', 'Pune', 'Shivajinagar', false, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.workers (
  id, passport_code, full_name, trade, skills, experience_years, daily_rate_inr,
  city, locality, latitude, longitude, location_point, availability, bio,
  languages, verification_status, simulated_ekyc_verified, trust_score,
  response_rate, completed_jobs_count, rating_avg, rating_count, voice_onboarded, is_seeded
) VALUES
  ('10000000-0000-4000-8000-000000000001', 'KS-MH-PUN-000101', 'Ramesh Jadhav', 'Plumber', ARRAY['Pipe Fitting', 'Bathroom Leak Repair', 'CPVC & PPR', 'Water Tank Plumbing'], 8.0, 850, 'Pune', 'Hadapsar', 18.5089, 73.9259, ST_SetSRID(ST_MakePoint(73.9259, 18.5089), 4326)::geography, 'available', '8 years specializing in concealed bathroom plumbing and leak diagnostics.', ARRAY['mr','hi','en'], 'verified_demo', true, 95, 96, 6, 4.90, 6, true, true),
  ('10000000-0000-4000-8000-000000000002', 'KS-MH-PUN-000102', 'Suresh Shinde', 'Electrician', ARRAY['MCB Distribution Box', '3-Phase Wiring', 'Inverter Installation', 'Earthing'], 7.0, 900, 'Pune', 'Hadapsar', 18.5135, 73.9321, ST_SetSRID(ST_MakePoint(73.9321, 18.5135), 4326)::geography, 'available', 'Residential and commercial electrician for DB upgrades and inverter wiring.', ARRAY['mr','hi'], 'verified_demo', true, 92, 94, 5, 4.80, 5, true, true),
  ('10000000-0000-4000-8000-000000000003', 'KS-MH-PUN-000103', 'Mahesh Pawar', 'Plumber', ARRAY['Leak Detection', 'Drain Unclogging', 'Sanitaryware Fitting'], 5.0, 750, 'Pune', 'Viman Nagar', 18.5679, 73.9143, ST_SetSRID(ST_MakePoint(73.9143, 18.5679), 4326)::geography, 'available', 'Same-day plumbing repairs and bathroom waterproofing.', ARRAY['mr','hi','en'], 'verified_demo', true, 84, 92, 4, 4.70, 4, false, true),
  ('10000000-0000-4000-8000-000000000004', 'KS-MH-PUN-000104', 'Ganesh Kamble', 'Mason', ARRAY['Brickwork', 'Plastering', 'Waterproofing', 'RCC Repair'], 11.0, 950, 'Pune', 'Kothrud', 18.5074, 73.8077, ST_SetSRID(ST_MakePoint(73.8077, 18.5074), 4326)::geography, 'available', 'Master mason handling terrace waterproofing and plastering.', ARRAY['mr','hi'], 'verified_demo', true, 91, 90, 7, 4.90, 5, true, true),
  ('10000000-0000-4000-8000-000000000005', 'KS-MH-PUN-000105', 'Imran Shaikh', 'Carpenter', ARRAY['Modular Kitchen', 'Door Alignment', 'Wardrobe Laminate'], 9.0, 1000, 'Pune', 'Wakad', 18.5987, 73.7604, ST_SetSRID(ST_MakePoint(73.7604, 18.5987), 4326)::geography, 'busy', 'Modular kitchen cabinets and custom woodwork.', ARRAY['hi','mr','en'], 'verified_demo', true, 88, 88, 5, 4.80, 5, true, true)
ON CONFLICT (passport_code) DO NOTHING;

INSERT INTO public.jobs (
  id, customer_id, customer_name, title, description, trade, required_skills,
  city, locality, latitude, longitude, location_point, estimated_duration,
  indicative_budget_min, indicative_budget_max, status, ai_generated, is_seeded
) VALUES
  ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Ananya Deshmukh', 'Leaking Bathroom Pipe & Angle Valve Repair', 'Need an experienced plumber near Hadapsar to fix a concealed CPVC bathroom wall leak.', 'Plumber', ARRAY['Pipe Fitting', 'Bathroom Leak Repair', 'CPVC & PPR'], 'Pune', 'Hadapsar', 18.5089, 73.9259, ST_SetSRID(ST_MakePoint(73.9259, 18.5089), 4326)::geography, 'Half day', 600, 950, 'open', true, true),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000101', 'Ananya Deshmukh', '8-Way MCB Box Upgrade & Inverter Backup Wiring', 'Upgrade fuse board in 2BHK flat in Hadapsar to MCB+RCCB box.', 'Electrician', ARRAY['MCB Distribution Box', 'Inverter Installation', 'Earthing'], 'Pune', 'Hadapsar', 18.5112, 73.9295, ST_SetSRID(ST_MakePoint(73.9295, 18.5112), 4326)::geography, '1 day', 900, 1400, 'open', false, true)
ON CONFLICT (id) DO NOTHING;
