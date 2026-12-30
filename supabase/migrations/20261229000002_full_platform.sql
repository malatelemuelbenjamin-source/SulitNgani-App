-- SulitNgani Full Platform Migration (Phases 2–11)
-- Run AFTER 20261229000001_phase1_foundation.sql when connecting Supabase.

alter table public.profiles
  add column if not exists referral_code text unique;

alter table public.businesses
  add column if not exists subscription_plan text not null default 'starter'
    check (subscription_plan in ('starter', 'growth', 'pro'));

create table if not exists public.business_branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  branch_name text not null,
  municipality text not null,
  address text not null,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.loyalty_card_programs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  branch_id uuid references public.business_branches (id) on delete set null,
  title text not null,
  description text not null default '',
  target_stamps integer not null check (target_stamps >= 3 and target_stamps <= 15),
  reward_title text not null,
  reward_description text not null default '',
  card_theme text not null default 'emerald' check (card_theme in ('emerald', 'forest', 'gold', 'slate')),
  join_code text not null unique,
  expiry_days integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_card_enrollments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  program_id uuid not null references public.loyalty_card_programs (id) on delete cascade,
  current_stamps integer not null default 0,
  total_stamps_earned integer not null default 0,
  rewards_earned integer not null default 0,
  joined_at timestamptz not null default now(),
  last_stamped_at timestamptz,
  unique (customer_id, program_id)
);

create table if not exists public.stamp_transactions (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.customer_card_enrollments (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  program_id uuid not null references public.loyalty_card_programs (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  type text not null check (type in ('stamp_added', 'bonus_stamp', 'reward_unlocked', 'reward_redeemed')),
  stamp_delta integer not null default 0,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.reward_vouchers (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.customer_card_enrollments (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  program_id uuid not null references public.loyalty_card_programs (id) on delete cascade,
  reward_title text not null,
  redemption_code text not null unique,
  status text not null default 'unlocked' check (status in ('unlocked', 'redeemed', 'expired')),
  unlocked_at timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users (id) on delete set null
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  description text not null default '',
  promo_type text not null check (promo_type in ('discount_percent', 'free_item', 'bonus_stamp')),
  coupon_code text not null,
  discount_label text not null,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_user_id uuid not null unique references auth.users (id) on delete cascade,
  referral_code text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.business_branches enable row level security;
alter table public.loyalty_card_programs enable row level security;
alter table public.customer_card_enrollments enable row level security;
alter table public.stamp_transactions enable row level security;
alter table public.reward_vouchers enable row level security;
alter table public.promotions enable row level security;
alter table public.referrals enable row level security;
alter table public.notifications enable row level security;

-- Public directory read for approved businesses and active cards/promos
create policy "Public can view active businesses"
  on public.businesses for select
  using (status = 'active');

create policy "Public can view active loyalty programs"
  on public.loyalty_card_programs for select
  using (is_active = true);

create policy "Public can view active promotions"
  on public.promotions for select
  using (is_active = true);

create policy "Customers view own enrollments"
  on public.customer_card_enrollments for select
  using (auth.uid() = customer_id or public.is_business_member(business_id, auth.uid()));

create policy "Customers view own transactions"
  on public.stamp_transactions for select
  using (auth.uid() = customer_id or public.is_business_member(business_id, auth.uid()));

create policy "Customers view own reward vouchers"
  on public.reward_vouchers for select
  using (auth.uid() = customer_id or public.is_business_member(business_id, auth.uid()));

create policy "Users manage own notifications"
  on public.notifications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
