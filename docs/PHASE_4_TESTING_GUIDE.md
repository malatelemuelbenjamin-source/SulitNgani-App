# SulitNgani — Phase 4 Testing Guide

## Automated Unit & Integration Tests

Run the Phase 4 Node test suite (uses built-in `node:test`, `node:assert/strict`, and an in-memory `localStorage` shim; zero extra dependencies required):

```bash
npx tsx --test tests/phase4_loyalty.test.ts
```

Coverage includes:
- Plain-text sanitization and PHP currency formatting (`en-PH`)
- WCAG 2.1 contrast ratio calculations
- Effective status derivation (`expired` from UTC timestamps; drafts remain `draft`)
- Validation for Step 1 (dates, duplicate internal references), Step 2 (HEX colors), Step 3 (stamp bounds `3–30`), Step 4 (fixed/percentage reward constraints), and Step 5 (inactive branch rejection)
- Presence of all 10 theme presets
- Draft creation, editing, persistence (`sulitngani_loyalty_campaigns_v1`), and cross-tenant branch stripping
- Full lifecycle: publish, immutable version snapshot, duplicate publish block, material rule lock on published campaigns, non-material edit allowance, pause, resume, duplicate (resets `internal_ref`, timestamps, strips inactive branches), archive, and archived edit lock
- Subscription quota (`max_campaigns`) and Starter premium-theme enforcement
- RBAC enforcement (viewer staff and cross-business owner blocked)

## Type Check & Production Build

```bash
npm run lint
npm run build
```

## Manual QA Checklist (Browser)

1. Navigate to `/business/loyalty-cards` as an active Business Owner and confirm the active data mode label (`Local Development Storage` vs `Supabase`).
2. Confirm zero fabricated campaigns appear on a fresh workspace and that the empty state prompts creation.
3. Click **Create Loyalty Card**, walk through Steps 1–6, and verify the sticky desktop live preview (and collapsible mobile preview) updates instantaneously for theme, colors, logo placement, stamp icon/shape/count/numbers, and simulation modes (`Empty` / `Partial` / `Completed`).
4. Verify low-contrast color combinations show a WCAG contrast warning without crashing.
5. Save a Draft, refresh the page, reopen via **Edit**, and confirm persistence.
6. Attempt to publish on a Starter plan using a premium theme or above `max_campaigns` and verify the honest block message.
7. Publish a valid campaign assigned to an active branch, verify version `v1` and event log entry on `/business/loyalty-cards/:id`, confirm material reward rules are locked during Edit, test **Pause**, **Resume**, **Duplicate**, **Preview** (`/business/loyalty-cards/:id/preview`), and **Archive**.
8. Open `/business/permissions` and confirm the 8 active Phase 4 `loyalty.*` permissions appear cleanly.

## Live Supabase Verification (Pending Credentials)

Once `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured in `.env.local` and migrations `000001`–`000005` are applied:
1. Verify RLS blocks anonymous, customer, and cross-business reads on all 4 `loyalty_*` tables.
2. Verify direct `UPDATE` from `draft` to `published` is rejected by `trg_loyalty_campaigns_protect_lifecycle`.
3. Verify `publish_loyalty_campaign(p_campaign_id)` enforces permissions, business activation, subscription limits, and branch validity atomically.
4. Verify campaign logo uploads (`2 MB` max) store under `business-logos/<business_id>/...`.
