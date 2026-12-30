# Business Roles & Permissions (Phase 3)

Route: `/business/permissions`

## Separation of Platform vs Business Roles
Platform roles (such as `super_admin`) are strictly isolated from business-level staff roles. A business owner **cannot** assign `super_admin` or access platform administration routes.

## Business Roles
- `business_owner` — Full operational authority over their own business, branches, staff, invitations, settings, activity logs, and subscription view.
- `branch_manager` — Views business profile, manages assigned branches and staff rosters, assigns staff to branches, views activity logs and subscription usage.
- `cashier` — Views business profile and assigned branch info. (Stamp/reward issuance permissions are locked for Phases 5–6.)
- `staff` — Views business profile and assigned branch info.
- `viewer` — Read-only access to business profile, branches, and activity logs.

## Active (Phase 3) vs Locked Future Permissions
Phase 3 enforces:
- `view_business_profile`, `edit_business_profile`
- `view_branches`, `create_branches`, `edit_branches`
- `manage_staff`, `invite_staff`, `assign_staff_branches`
- `view_activity_logs`, `view_subscription`, `manage_settings`

Locked until future phases:
- `create_loyalty_cards`, `edit_loyalty_cards` (Phase 4)
- `issue_stamps` (Phase 5)
- `redeem_rewards` (Phase 6)
- `manage_promotions` (Phase 7)
- `view_customer_records` (Phase 8)
- `view_analytics` (Phase 9)

## Backend Enforcement
In Supabase mode, `supabase/migrations/20261229000004_phase3_business_management.sql` mirrors these rules inside `business_permissions`, `business_role_permissions`, and row-level security policies.
