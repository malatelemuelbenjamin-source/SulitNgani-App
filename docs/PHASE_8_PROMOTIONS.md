# SulitNgani Phase 8 — Promotions & Discount Campaigns

## Overview
Phase 8 introduces digital promotions, configurable discount rules, immutable published snapshots, usage limits, customer eligibility gates, and performance tracking without modifying Phase 1–7 loyalty or reward workflows.

## Supported Promotion Types
1. `percentage_discount` — Percentage off (`0 < pct <= 100`) with optional maximum discount cap and minimum purchase requirement.
2. `fixed_discount` — Fixed PHP discount amount (`> 0`), clamped so the final purchase amount is never negative.
3. `free_item` — Complimentary item or service verified at the branch counter.
4. `buy_one_take_one` — Buy 1, Get 1 Free promotional offer.
5. `minimum_purchase` — Conditional discount unlocked when verified purchase meets or exceeds minimum PHP spend.
6. `special_member` — Member-targeted offers (e.g., loyalty card holders).
7. `limited_time` — Time-bounded promotional offers with optional daily window.
8. `referral_promotion` — Coupon campaigns linked to qualified customer referrals.

## Lifecycle & Snapshot Rules
Transitions enforced identically in both local mode and PostgreSQL RPCs:
- `DRAFT` → `SCHEDULED` | `ACTIVE` | `ARCHIVED`
- `SCHEDULED` → `ACTIVE` | `PAUSED` | `ARCHIVED`
- `ACTIVE` → `PAUSED` | `EXPIRED` | `SOLD_OUT` | `ARCHIVED`
- `PAUSED` → `ACTIVE` | `EXPIRED` | `ARCHIVED`
- `EXPIRED` / `SOLD_OUT` → `ARCHIVED`

Editing an already-published promotion increments `current_version_number` and appends a new immutable record in `promotional_campaign_versions`. Previously claimed customer coupons retain their locked `promotion_snapshot`.

## Pages
- `/business/promotions` — KPI dashboard (9 metrics), filters (search, status, type, branch), campaign list.
- `/business/promotions/create` & `/:id/edit` — 6-step responsive creation wizard.
- `/business/promotions/:id` & `/:id/usage` — Detail, lifecycle controls, usage ledger, version history.
- `/customer/promotions` & `/:id` — Public discovery with municipality, category, type, availability, and expiring-soon filters.
