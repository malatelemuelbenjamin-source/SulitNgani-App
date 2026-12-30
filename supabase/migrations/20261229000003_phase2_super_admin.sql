-- =============================================================================
-- SulitNgani Phase 2: Super Admin Dashboard & Central Platform Management
-- Incremental migration preserving all Phase 1 & Turn 2 tables/records.
-- =============================================================================

-- 1. Account status on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active'
  CHECK (account_status IN ('active', 'suspended'));

-- 2. Extended audit log metadata
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS previous_status TEXT,
  ADD COLUMN IF NOT EXISTS new_status TEXT,
  ADD COLUMN IF NOT EXISTS reason TEXT;

-- 3. Provinces & Municipalities
CREATE TABLE IF NOT EXISTS public.provinces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL DEFAULT 'Philippines',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.municipalities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id UUID NOT NULL REFERENCES public.provinces(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (province_id, name)
);

-- Seed Marinduque launch province & 6 municipalities idempotently
INSERT INTO public.provinces (name, country)
VALUES ('Marinduque', 'Philippines')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.municipalities (province_id, name)
SELECT p.id, m.name
FROM public.provinces p
CROSS JOIN (VALUES ('Boac'), ('Gasan'), ('Buenavista'), ('Mogpog'), ('Santa Cruz'), ('Torrijos')) AS m(name)
WHERE p.name = 'Marinduque'
ON CONFLICT (province_id, name) DO NOTHING;

-- 4. Business verification requests & status history
CREATE TABLE IF NOT EXISTS public.business_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'approved', 'rejected', 'correction_requested')),
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.business_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Configurable Subscription Plans
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_monthly NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price_monthly >= 0),
  price_annual NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price_annual >= 0),
  max_branches INT NOT NULL DEFAULT 1 CHECK (max_branches >= 1),
  max_campaigns INT NOT NULL DEFAULT 2 CHECK (max_campaigns >= 1),
  max_staff INT NOT NULL DEFAULT 2 CHECK (max_staff >= 1),
  analytics_tier TEXT NOT NULL DEFAULT 'Basic analytics',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.subscription_plans (code, name, description, price_monthly, price_annual, max_branches, max_campaigns, max_staff, analytics_tier)
VALUES
  ('STARTER', 'Starter', 'Essential loyalty foundation for single-branch local businesses.', 299, 2990, 1, 2, 2, 'Basic analytics'),
  ('BUSINESS', 'Business', 'Multi-branch capabilities and deeper reporting for growing shops.', 599, 5990, 3, 5, 10, 'Advanced analytics'),
  ('PREMIUM', 'Premium', 'High-capacity loyalty campaigns and promotions across provinces.', 999, 9990, 10, 10, 30, 'Advanced promotions & analytics')
ON CONFLICT (code) DO NOTHING;

-- 6. Manual Business Subscriptions
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'expired', 'cancelled', 'suspended')),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  payment_verified BOOLEAN NOT NULL DEFAULT false,
  admin_notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Platform notification broadcasts & settings
CREATE TABLE IF NOT EXISTS public.notification_broadcasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  recipient_group TEXT NOT NULL CHECK (recipient_group IN ('all_users', 'business_owners', 'customers', 'selected_business')),
  target_business_id UUID REFERENCES public.businesses(id) ON DELETE SET NULL,
  recipient_count INT NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id TEXT PRIMARY KEY DEFAULT 'global' CHECK (id = 'global'),
  platform_name TEXT NOT NULL DEFAULT 'SulitNgani',
  tagline TEXT NOT NULL DEFAULT 'Ang Bawat Bili, May Reward!',
  description TEXT NOT NULL DEFAULT 'Digital loyalty cards and customer rewards platform for Filipino local businesses.',
  support_email TEXT NOT NULL DEFAULT '',
  default_country TEXT NOT NULL DEFAULT 'Philippines',
  default_province TEXT NOT NULL DEFAULT 'Marinduque',
  primary_color TEXT NOT NULL DEFAULT '#087F5B',
  accent_color TEXT NOT NULL DEFAULT '#F5B942',
  enable_customer_registration BOOLEAN NOT NULL DEFAULT true,
  enable_business_registration BOOLEAN NOT NULL DEFAULT true,
  require_business_approval BOOLEAN NOT NULL DEFAULT true,
  maintenance_mode BOOLEAN NOT NULL DEFAULT false,
  maintenance_announcement TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'Asia/Manila',
  currency TEXT NOT NULL DEFAULT 'PHP',
  default_language TEXT NOT NULL DEFAULT 'en',
  default_plan_code TEXT NOT NULL DEFAULT 'STARTER',
  trial_duration_days INT NOT NULL DEFAULT 14,
  subscriptions_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (id) VALUES ('global') ON CONFLICT (id) DO NOTHING;

-- 8. Row-Level Security (Strict Super Admin enforcement)
ALTER TABLE public.provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.municipalities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Public read for active geography and plans; Super Admin write
CREATE POLICY "Public read provinces" ON public.provinces FOR SELECT USING (true);
CREATE POLICY "Super admin manage provinces" ON public.provinces FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Public read municipalities" ON public.municipalities FOR SELECT USING (true);
CREATE POLICY "Super admin manage municipalities" ON public.municipalities FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Public read active plans" ON public.subscription_plans FOR SELECT USING (is_archived = false OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "Super admin manage plans" ON public.subscription_plans FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Verification, status history, subscriptions: owner read own, Super Admin full access
CREATE POLICY "Owner read own verification" ON public.business_verification_requests FOR SELECT
  USING (
    public.has_role(auth.uid(), 'super_admin')
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
  );
CREATE POLICY "Super admin manage verification" ON public.business_verification_requests FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Owner read own status history" ON public.business_status_history FOR SELECT
  USING (
    public.has_role(auth.uid(), 'super_admin')
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
  );
CREATE POLICY "Super admin insert status history" ON public.business_status_history FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Owner read own subscription" ON public.subscriptions FOR SELECT
  USING (
    public.has_role(auth.uid(), 'super_admin')
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid())
  );
CREATE POLICY "Super admin manage subscriptions" ON public.subscriptions FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Broadcasts & platform settings: Super Admin only (except read global settings)
CREATE POLICY "Super admin manage broadcasts" ON public.notification_broadcasts FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Public read platform settings" ON public.platform_settings FOR SELECT USING (true);
CREATE POLICY "Super admin update platform settings" ON public.platform_settings FOR UPDATE
  USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Indexes for dashboard queries
CREATE INDEX IF NOT EXISTS idx_biz_verif_business ON public.business_verification_requests(business_id);
CREATE INDEX IF NOT EXISTS idx_biz_status_history_biz ON public.business_status_history(business_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_municipalities_prov ON public.municipalities(province_id);
