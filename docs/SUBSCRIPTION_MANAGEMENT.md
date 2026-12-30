# Manual Subscription Management

Phase 2 implements **Manual subscription management** only. No automated payment gateway, card charging, or webhook billing is active yet.

## Initial Configurable Plans
- **STARTER** — PHP 299 / month (PHP 2,990 / year) · 1 branch, 2 campaigns, 2 staff seats
- **BUSINESS** — PHP 599 / month (PHP 5,990 / year) · 3 branches, 5 campaigns, 10 staff seats
- **PREMIUM** — PHP 999 / month (PHP 9,990 / year) · 10 branches, 10 campaigns, 30 staff seats

Administrators can create additional plans, adjust prices/limits, or archive unused plans from `/admin/plans`. Plans already assigned to businesses are archived rather than deleted.

## Assigning & Verifying Subscriptions
From `/admin/subscriptions` or a business detail page (`/admin/businesses/:id`), a Super Admin can:
1. Select the business and plan.
2. Choose `monthly` or `annual` billing cycle.
3. Set status (`trial`, `active`, `expired`, `cancelled`, `suspended`).
4. Set start and optional end dates.
5. Explicitly toggle **Payment verified manually** after confirming an offline transfer/receipt. Subscriptions are never marked paid automatically.
6. Record admin notes and a logged change reason.

## Transparency Note
Configuration limits (such as `max_staff` and `max_branches`) are persisted now for upcoming backend quota enforcement in later phases.
