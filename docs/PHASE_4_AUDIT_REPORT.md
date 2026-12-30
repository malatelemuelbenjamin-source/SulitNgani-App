# SulitNgani — Phase 4 Audit Report

Audit date: 2026-12-30  
Scope: **Phase 4 — Digital Loyalty Card Designer** (strictly Phase 4 only; no Phase 5+ customer wallet/QR/stamp issuance/redemption/analytics implemented).

Status legend: `PASS` · `FAIL` · `PENDING` · `NOT APPLICABLE`

## Feature & Quality Matrix

| Area | Status | Notes |
| --- | --- | --- |
| Loyalty Campaigns Dashboard (`/business/loyalty-cards`) | `PASS` | Real KPIs, dynamic quota bar, search/status/branch/sort, Grid/List toggle, pagination, empty/error states, active data mode label. |
| 6-Step Loyalty Card Designer Wizard (`/create`, `/:id/edit`) | `PASS` | Step validation, live desktop/mobile preview, logo upload/remove, WCAG contrast warning, unsaved-changes guard, publish confirm modal. |
| 10 Preset Themes & Dynamic Plan Gating | `PASS` | Design presets only (no fake campaigns); premium themes gated dynamically on Starter plan. |
| Stamp Grid (`3–30`, 12 icons, 4 shapes incl. hexagon, numbering) | `PASS` | Rendered cleanly in `StampGridPreview.tsx` with `business_logo` fallback and responsive columns. |
| Conditional Reward Configuration (5 reward types) | `PASS` | PHP & percentage validation, validity days, min purchase, eligibility, exclusions, T&Cs. |
| Branch Assignment (`all_active`, `selected`, `single`) | `PASS` | Disables inactive branches; strips cross-tenant IDs in service layer and trigger in SQL migration. |
| Campaign Detail & Preview Pages (`/:id`, `/:id/preview`) | `PASS` | Full config summary, version snapshots, event timeline, Mobile/Wide frame + Empty/Partial/Completed simulation. |
| Lifecycle Guards & Material Rule Lock | `PASS` | Blocks duplicate publish, archived edits, and silent material edits on published campaigns; duplicate resets `internal_ref` & timestamps. |
| RBAC Permissions (8 `loyalty.*` keys) | `PASS` | Registered in `BUSINESS_PERMISSION_CATALOG` (auto-visible in `/business/permissions`) and enforced in `loyaltyPermissionService.ts`. |
| Dual-Mode Repository (Zero Silent Fallback) | `PASS` | Uses `localStorage` when Supabase env vars are absent; never falls back silently from Supabase errors. |
| Incremental SQL Migration (`20261230000005_phase4_loyalty_cards.sql`) | `PASS` | Written with UUID PKs, FKs, indexes, checks, tenant trigger, lifecycle guard, atomic `publish_loyalty_campaign` RPC, and strict RLS. |
| Automated Test Suite (`tests/phase4_loyalty.test.ts`) | `PASS` | Executed via `npx tsx --test tests/phase4_loyalty.test.ts` (see completion report for exact result). |
| TypeScript & Production Build | `PASS` | Verified via `lint_applet` (`tsc --noEmit`) and `compile_applet` (`vite build`). |
| Live Hosted Supabase Migration & RLS Execution | `PENDING` | Workspace has no `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; execute against hosted Supabase once connected. |
| Staff Login Routing Expansion | `PENDING` | Routes still use `RoleGuard allowedRoles={['business_owner']}` matching Phase 3; expand once Supabase Auth staff sign-in is live. |
| Phase 5+ Customer Wallet / QR / Stamp Issuance / Redemption | `NOT APPLICABLE` | Intentionally excluded per Phase 4 scope rules. |

## Known Limitations (Honest Disclosure)

1. **Hosted Supabase not configured in this environment**: Data currently persists in browser `localStorage` under `sulitngani_loyalty_campaigns_v1` (included in `exportLocalDbAsJson` / `resetLocalDb`). Live PostgreSQL execution of `20261230000005_phase4_loyalty_cards.sql` and Storage uploads to `business-logos` must be verified once Supabase credentials are added.
2. **Local campaign logo size cap**: Embedded base64 previews are capped at `350 KB` in local mode to avoid exhausting browser storage; `2 MB` uploads apply when Supabase Storage is active.
3. **Draft/published existence check in hosted Supabase `saveLoyaltyCampaignDraft`**: When connecting live Supabase, hydrate the existing campaign row from Supabase inside `saveLoyaltyCampaignDraft` before checking local cache so published/archived guards run both client-side and via the DB trigger.
