-- ============================================================================
-- KAAM-SETU V2.0 — Row Level Security (RLS) Policies
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_passports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_logs ENABLE ROW LEVEL SECURITY;

-- Helper: check if current authenticated user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE auth_user_id = auth.uid() AND role = 'admin'
  );
$$;

-- Profiles: users read/update own profile; admins read all; phone_encrypted never exposed publicly
CREATE POLICY "profiles_self_select" ON public.profiles
  FOR SELECT USING (auth_user_id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_self_insert" ON public.profiles
  FOR INSERT WITH CHECK (auth_user_id = auth.uid());

CREATE POLICY "profiles_self_update" ON public.profiles
  FOR UPDATE USING (auth_user_id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_self_delete" ON public.profiles
  FOR DELETE USING (auth_user_id = auth.uid() OR public.is_admin());

-- Workers: public discovery allowed for public fields; workers manage their own record
CREATE POLICY "workers_public_read" ON public.workers
  FOR SELECT USING (true);

CREATE POLICY "workers_owner_write" ON public.workers
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = workers.profile_id AND p.auth_user_id = auth.uid()
    ) OR public.is_admin()
  );

-- Portfolio items: public read unless flagged; worker owns write
CREATE POLICY "portfolio_public_read" ON public.portfolio_items
  FOR SELECT USING (status <> 'flagged' OR public.is_admin() OR EXISTS (
    SELECT 1 FROM public.workers w JOIN public.profiles p ON p.id = w.profile_id
    WHERE w.id = portfolio_items.worker_id AND p.auth_user_id = auth.uid()
  ));

CREATE POLICY "portfolio_owner_write" ON public.portfolio_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workers w JOIN public.profiles p ON p.id = w.profile_id
      WHERE w.id = portfolio_items.worker_id AND p.auth_user_id = auth.uid()
    ) OR public.is_admin()
  );

-- Work Passports: public verification read when worker enables publicPassport
CREATE POLICY "passports_public_verify" ON public.work_passports
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workers w
      WHERE w.id = work_passports.worker_id
        AND COALESCE((w.privacy_settings->>'publicPassport')::boolean, true) = true
    ) OR public.is_admin()
  );

CREATE POLICY "passports_admin_or_owner_write" ON public.work_passports
  FOR ALL USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.workers w JOIN public.profiles p ON p.id = w.profile_id
      WHERE w.id = work_passports.worker_id AND p.auth_user_id = auth.uid()
    )
  );

-- Jobs: open jobs readable by everyone; customer owns their jobs
CREATE POLICY "jobs_public_read" ON public.jobs
  FOR SELECT USING (true);

CREATE POLICY "jobs_customer_write" ON public.jobs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = jobs.customer_id AND p.auth_user_id = auth.uid()
    ) OR public.is_admin()
  );

-- Job Applications: visible to the worker who applied or the job's customer
CREATE POLICY "applications_party_select" ON public.job_applications
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.workers w JOIN public.profiles p ON p.id = w.profile_id
      WHERE w.id = job_applications.worker_id AND p.auth_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.jobs j JOIN public.profiles p ON p.id = j.customer_id
      WHERE j.id = job_applications.job_id AND p.auth_user_id = auth.uid()
    )
  );

CREATE POLICY "applications_party_write" ON public.job_applications
  FOR ALL USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.workers w JOIN public.profiles p ON p.id = w.profile_id
      WHERE w.id = job_applications.worker_id AND p.auth_user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.jobs j JOIN public.profiles p ON p.id = j.customer_id
      WHERE j.id = job_applications.job_id AND p.auth_user_id = auth.uid()
    )
  );

-- Reviews: publicly readable; ONLY insertable by the customer of a completed application
CREATE POLICY "reviews_public_read" ON public.reviews
  FOR SELECT USING (true);

CREATE POLICY "reviews_verified_hire_insert" ON public.reviews
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.job_applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.profiles p ON p.id = j.customer_id
      WHERE a.id = reviews.application_id
        AND a.status IN ('completed', 'reviewed')
        AND p.auth_user_id = auth.uid()
    )
  );

-- Fraud alerts: admin only
CREATE POLICY "fraud_admin_only" ON public.fraud_alerts
  FOR ALL USING (public.is_admin());

-- Notifications & Consent logs: owner only
CREATE POLICY "notifications_owner" ON public.notifications
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = notifications.profile_id AND p.auth_user_id = auth.uid()
    ) OR public.is_admin()
  );

CREATE POLICY "consent_owner" ON public.consent_logs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = consent_logs.profile_id AND p.auth_user_id = auth.uid()
    ) OR public.is_admin()
  );
