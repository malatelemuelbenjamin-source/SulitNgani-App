# SulitNgani — Phase 4 Database Guide

## Migration File

- **`supabase/migrations/20261230000005_phase4_loyalty_cards.sql`**

Apply **after**:
1. `20261229000001_phase1_foundation.sql`
2. `20261229000002_full_platform.sql`
3. `20261229000003_phase2_super_admin.sql`
4. `20261229000004_phase3_business_management.sql`

This migration is incremental and idempotent (`if not exists`, `on conflict do nothing`, `create or replace function`). Existing Phase 1–3 records and custom staff permission overrides are preserved.

## New Tables

1. **`public.loyalty_campaigns`**
   - UUID primary key, foreign key to `public.businesses(id)` (`on delete restrict`).
   - Core metadata (`name`, `description`, `internal_ref`, `program_type`, `status`), structured JSONB configs (`design_config`, `stamp_config`, `reward_config`), denormalized `required_stamps` (`check 3..30`), `branch_assignment_mode`, schedule columns (`no_expiration`, `starts_at`, `ends_at`), and actor/lifecycle timestamps.
   - Unique index `uq_loyalty_campaigns_internal_ref` on `(business_id, upper(internal_ref)) where internal_ref is not null`.
   - Date consistency check constraint and `trg_loyalty_campaigns_updated_at`.
2. **`public.loyalty_campaign_branches`**
   - Links campaigns to `public.business_branches(id)` with `unique (campaign_id, branch_id)`.
   - Trigger `trg_lcb_tenant_check` guarantees both campaign and branch belong to the exact same `business_id`.
3. **`public.loyalty_campaign_versions`**
   - Immutable snapshots (`unique (campaign_id, version_number)`) written when publishing and on paused material rule changes.
   - Append-only RLS (no update/delete policies).
4. **`public.loyalty_campaign_events`**
   - Append-only audit stream tracking `campaign_created`, `draft_updated`, `campaign_published`, `campaign_paused`, `campaign_resumed`, `campaign_archived`, `campaign_duplicated`, `branches_updated`, and `campaign_updated`.

## Security Functions & Triggers

- **`public.has_business_permission(check_business_id, check_user_id, check_permission)`**: Authorizes `super_admin`, business owner (`is_business_owner`), or active `business_staff_records` whose role holds `check_permission` in `business_role_permissions`.
- **`public.protect_loyalty_campaign_lifecycle()`**: Blocks ownership reassignment, edits to archived campaigns, direct `draft -> published` updates bypassing the RPC, and silent material rule mutations on published campaigns.
- **`public.publish_loyalty_campaign(p_campaign_id)`**: Transactional `security definer` RPC executing row-level locking (`for update`), verifying `loyalty.publish` permission, active business status, verification state, active/trial subscription eligibility, dynamic `max_campaigns` quota, Starter premium-theme gating, date/reward validation, and `>= 1` active same-tenant branch before updating status, creating a version snapshot, inserting a lifecycle event, and writing `business_activity_logs`.

## Row-Level Security (RLS)

All four tables enable strict RLS for `authenticated` users only (zero anonymous or customer read access to private campaigns/drafts):
- `SELECT`: Requires `loyalty.view` on `business_id`.
- `INSERT` (`loyalty_campaigns`): Requires `loyalty.create`, `status = 'draft'`, `created_by = auth.uid()`, `updated_by = auth.uid()`.
- `UPDATE` (`loyalty_campaigns`): Requires `loyalty.edit`, `loyalty.pause`, or `loyalty.archive`, and `updated_by = auth.uid()`.
- `loyalty_campaign_branches`: Managed by `loyalty.assign_branches`, `loyalty.create`, or `loyalty.edit`.
- `loyalty_campaign_versions` & `loyalty_campaign_events`: Append-only (`SELECT` / `INSERT` only).

## Seeded Permissions

Inserted idempotently into `public.business_permissions` (existing Phase 3 placeholder keys remain untouched for backwards compatibility):
- `loyalty.view`, `loyalty.create`, `loyalty.edit`, `loyalty.publish`, `loyalty.pause`, `loyalty.archive`, `loyalty.duplicate`, `loyalty.assign_branches`.

Default grants in `public.business_role_permissions` (`on conflict do nothing`):
- `business_owner`: all 8 permissions.
- `branch_manager`: `loyalty.view`, `loyalty.assign_branches`.
- `viewer`: `loyalty.view`.
