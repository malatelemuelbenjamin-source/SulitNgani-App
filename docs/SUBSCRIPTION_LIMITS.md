# Subscription Plan Limits Guide (Phase 3)

Route: `/business/subscription`

## Single Source of Truth
Phase 3 does **not** hardcode branch or staff limits. All allowance checks call `getActivePlanAndLimits(businessId)` in `src/services/businessStore.ts`, which reads dynamically from Phase 2's Super Admin records (`adminStore.plans` and `adminStore.subscriptions`).

## Tracked Resources
- **Branches (`max_branches`):** Counts active operational branches for the business. Checked before creating a new branch or reactivating an inactive branch.
- **Staff Seats (`max_staff`):** Counts active staff members **plus** pending unexpired invitations. Checked before creating a new invitation or reactivating an inactive staff member.
- **Campaigns (`max_campaigns`):** Displayed for visibility ahead of Phase 4 loyalty card designer limits.

## Upgrade Requests (Manual Billing)
No automated payment gateway is connected. Clicking **Request Plan Upgrade** submits a transparent manual inquiry message without simulating payment capture or automatically altering subscription status. Super Admins review and update subscriptions inside `/admin/subscriptions`.

## Supabase Server-Side Enforcement
`public.check_business_branch_limit(target_business_id uuid)` is included in `20261229000004_phase3_business_management.sql` to mirror active-plan branch checks directly in PostgreSQL.
