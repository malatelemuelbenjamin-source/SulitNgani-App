# Phase 5: Database Guide

## Migration File
Apply incrementally after Phases 1–4:
- `supabase/migrations/20261230000006_phase5_customer_wallet.sql`

## New Tables
1. `public.customer_permissions` — Dedicated catalog of 8 `customer.*` permissions (isolated from business staff role matrix).
2. `public.customer_profiles` — Minimal customer profile linked 1:1 to `auth.users` (`municipality_id`, `municipality_name`, `province_name`, optional `barangay`/`phone`, `onboarding_completed`, `terms_accepted_at`).
3. `public.customer_preferences` — Notification preference toggles and preferred municipality.
4. `public.customer_wallet_cards` — Customer campaign enrollments with `unique (customer_id, campaign_id)`, FK to `loyalty_campaign_versions`, and column-protection trigger (`trg_cwc_protect_columns`).
5. `public.customer_notifications` — Self-owned wallet and account notification records with unread index (`where read_at is null`).
6. `public.customer_deletion_requests` — Honest logged deletion requests (`status in ('requested', 'under_review', 'cancelled')`), unique pending request per user.

## Public-Safe Discovery Views
Granted `SELECT` to `anon, authenticated` — exclude drafts, private emails, `owner_id`, internal notes, staff records, and subscriptions:
- `public.public_business_branches`
- `public.public_eligible_businesses`
- `public.public_published_loyalty_campaigns`

## Atomic RPCs (`security definer`, `set search_path = public`)
- `public.enroll_customer_in_loyalty_campaign(p_campaign_id uuid)` — Uses `auth.uid()`, checks customer role & account status, validates campaign/business/verification/branch eligibility, links latest immutable version snapshot, prevents duplicates, and emits `card_added` notification.
- `public.get_my_wallet_cards()` — Returns caller's wallet cards resolved against immutable version snapshots.

## Storage Bucket
- `customer-avatars` (public read, `2 MB`, PNG/JPG/WebP, owner-folder-scoped insert/update/delete RLS).

## Dual-Mode Integrity
When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, errors throw directly to the UI — Phase 5 services never silently fall back to `localStorage`.
