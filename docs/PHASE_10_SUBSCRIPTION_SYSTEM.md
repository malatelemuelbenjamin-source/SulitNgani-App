# SulitNgani — Phase 10: Subscription & Membership System

## Overview
Phase 10 adds a complete SaaS subscription, business membership, manual payment verification, entitlement enforcement, and monetization reporting layer to SulitNgani while preserving all Phase 1–9 functionality.

## Subscription Lifecycle
Supported statuses:
- `TRIAL`: Active time-limited free trial (one eligible trial per business, configurable duration, default 14 days).
- `ACTIVE`: Verified paid subscription within `[current_period_start, current_period_end)`.
- `PENDING_PAYMENT`: Optional transitional state while awaiting manual payment verification.
- `GRACE_PERIOD`: Configurable post-expiration grace window for paid plans before restricting new paid operations.
- `EXPIRED`: Period and grace window ended; **zero business data or customer rewards are deleted**.
- `SUSPENDED`: Administratively suspended with mandatory reason.
- `CANCELLED`: Cancelled subscription with full historical preservation.

## Timestamps & Currency
- All timestamps are stored in **UTC** ISO-8601 format (`timestamptz` in Supabase).
- All dates shown in UI use **`Asia/Manila` (UTC+8)**.
- All monetary values use **PHP** with integer-centavo math (`toCentavos`/`fromCentavos`) to eliminate floating-point drift.

## Explicit Phase Boundaries
No automatic payment gateways (GCash/Maya APIs, card processing, automatic bank feeds, or automatic recurring charges) are implemented in Phase 10. All payments are manual records verified by an authorized Super Admin.

## Routes
### Business Subscription Portal (`/business/subscription*`)
- `/business/subscription` — Overview, countdown, agreed price snapshot, live resource usage, feature entitlements
- `/business/subscription/plans` — Monthly/annual plan cards, free trial activation
- `/business/subscription/checkout` — Charge calculation & configured payment channels
- `/business/subscription/payment` — Manual payment submission, private proof upload, status tracking
- `/business/subscription/history` — Billing periods & printable payment confirmation records
- `/business/subscription/manage` — Renewal, upgrade link, scheduled downgrade compatibility check

### Super Admin Billing (`/admin/billing*`)
- `/admin/billing` — Monetization dashboard (collections vs MRR vs pending)
- `/admin/billing/plans` — Plan management & optional template seeding
- `/admin/billing/plans/create` — Create draft plan
- `/admin/billing/plans/:id` — Plan detail & immutable version snapshots
- `/admin/billing/plans/:id/edit` — Edit plan (preserves existing subscriber snapshots)
- `/admin/billing/subscriptions` — Lifecycle controls, trial extensions, rollout policy toggle
- `/admin/billing/payments` — Manual payment review queue
- `/admin/billing/payments/:id` — Proof inspection, atomic approve, reject w/ reason
- `/admin/billing/reports` — Billing ledger CSV export & immutable audit ledger
