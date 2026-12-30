# SulitNgani — Phase 10: Database Migration & Storage Setup

## Migration File
`supabase/migrations/20261230000011_phase10_subscription_billing.sql`

Preserves all previous migrations (`000001` through `000010`).

## Tables Added
- `billing_settings` (rollout mode, trial/grace defaults, configured manual payment methods)
- `subscription_plans`
- `subscription_plan_versions` (immutable snapshots)
- `business_subscriptions`
- `subscription_trial_claims` (enforces one eligible trial per business)
- `subscription_entitlements`
- `subscription_payment_submissions` (unique partial index preventing duplicate active reference numbers)
- `subscription_billing_periods` (immutable trigger blocks `UPDATE`/`DELETE`)
- `subscription_audit_events` (immutable trigger blocks `UPDATE`/`DELETE`)

## RPC Functions
- `public.is_billing_super_admin()`
- `public.is_business_owner_of(p_business_id uuid)`
- `public.approve_subscription_payment(p_submission_id uuid, p_review_note text)` (`SECURITY DEFINER`, row-locked atomic approval + idempotency key)
- `public.reject_subscription_payment(p_submission_id uuid, p_reason text)`

## Private Storage Bucket Configuration (Manual Step)
Create a **private** (`public = false`) Supabase Storage bucket named `payment-proofs`.
- Path convention: `private/payment-proofs/{business_id}/{submission_id}/{filename}`
- Policies: allow business owner insert/select scoped to their `business_id` prefix; allow Super Admin select via `public.is_billing_super_admin()`. Never generate public URLs for payment proofs.

## Local Mode Parity
When `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are unset, Phase 10 stores data in `localStorage` under `sulitngani_billing_engine_v1` and displays **Development Mode — Local Data**.
