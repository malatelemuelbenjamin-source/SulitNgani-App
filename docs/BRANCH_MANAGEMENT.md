# Multi-Branch Management Guide (Phase 3)

Routes:
- `/business/branches` — Directory, search, filter, sort, pagination, KPIs, and plan allowance meter.
- `/business/branches/new` — Create branch form.
- `/business/branches/:id` — Branch profile, operating hours, assigned staff, and activity log.
- `/business/branches/:id/edit` — Edit branch form.

## Core Data Rules
- **Unique Branch Code:** Each branch code is normalized (trimmed/uppercased) and enforced unique per business (`uq_business_branches_code` in PostgreSQL).
- **Single Main Branch:** Each business may have at most one branch marked `is_main_branch = true` (`uq_business_branches_single_main` partial unique index). Promoting a new branch as main demotes the previous main branch atomically.
- **No Fabricated Coordinates:** Latitude and longitude are optional numeric fields left empty unless explicitly provided by the business owner.
- **Branch Types:** `main`, `regular`, `satellite`, `kiosk`, `other`.
- **Operational Status:** Branches are deactivated rather than hard-deleted (`active` / `inactive`) to preserve historical audit references and staff assignments.
- **Dynamic Plan Limit Check:** Creating or reactivating a branch reads the live active plan limit (`max_branches`) from Phase 2 `adminStore.plans` / `adminStore.subscriptions`.

## Active Branch Selector
The header `BranchSelector` (powered by `BranchContext`) persists the selected branch under `sulitngani-selected-branch-v1` and filters available branches according to the signed-in member's role and assignments.
