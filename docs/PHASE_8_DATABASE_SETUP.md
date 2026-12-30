# SulitNgani Phase 8 — Database Setup & Migration Guide

## Migration File
Apply incrementally **after** Phase 1–7 migrations (`000001` through `000008`):
- `supabase/migrations/20261230000009_phase8_promotions_referrals.sql`

Do **not** modify previously applied migrations.

## Schema Additions
### Tables Created (8)
1. `promotional_campaigns` — Campaign configuration, rules, inventory counters, lifecycle status.
2. `promotional_campaign_versions` — Immutable published version snapshots.
3. `customer_coupons` — Claimed/issued coupons with locked `promotion_snapshot`.
4. `coupon_claim_sessions` — Short-lived single-use claim QR sessions (SHA-256 hashes only).
5. `coupon_redemption_transactions` — Append-only redemption & reversal ledger with DB trigger blocking `UPDATE`/`DELETE`.
6. `referral_campaigns` — Business referral campaign rules and non-cash reward links.
7. `customer_referral_codes` — Unique `SULIT-XXXXXX` referral code per customer.
8. `referral_transactions` — Attribution, qualification, reward issuance, and rejection records.

### Permissions Seeded (12)
`promotions.view`, `promotions.create`, `promotions.edit`, `promotions.publish`, `promotions.pause`, `coupons.view`, `coupons.redeem`, `coupons.reverse`, `coupons.history`, `referrals.view`, `referrals.manage`, `referrals.history`. Legacy `manage_promotions` is marked active for Phase 8.

### Security-Definer RPCs (20)
All client operations mirror PostgreSQL security-definer RPCs using `set search_path = public` and `grant execute ... to authenticated`:
`create_promotional_campaign_draft`, `update_promotional_campaign_draft`, `publish_promotional_campaign`, `transition_promotional_campaign_status`, `get_business_promotion_metrics`, `get_public_promotions`, `claim_digital_coupon`, `get_my_coupons`, `create_coupon_claim_session`, `cancel_coupon_claim_session`, `validate_coupon_claim_session`, `redeem_digital_coupon`, `reverse_coupon_redemption`, `get_customer_coupon_history`, `get_or_create_my_referral_code`, `create_referral_campaign`, `apply_referral_code`, `qualify_and_reward_referral`, `reject_referral`, `get_my_referrals`.

## Data Mode Separation
- When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are **unset**, `getPromotionDataMode()` returns `'local'` (`sulitngani_promo_engine_v1` in `localStorage`) and UI screens show `Development Mode — Local Data`.
- When configured, calls go directly to Supabase RLS/RPCs with no silent local fallback.
- Local export (`sulitngani-local-v8`) omits `claim_sessions` and all token hashes.
