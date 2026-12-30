# SulitNgani — Phase 4: Digital Loyalty Card Designer

**Official tagline:** *"Ang Bawat Bili, May Reward!"*

Phase 4 introduces the multi-step Digital Loyalty Card Designer and campaign lifecycle management system inside the Business Owner Dashboard. It is strictly scoped to **designing, configuring, assigning, previewing, publishing, pausing, resuming, duplicating, and archiving** digital stamp cards.

> Customer enrollment, digital wallet, QR scanning, stamp issuance, reward redemption, coupons, referrals, and transaction-based analytics are intentionally **deferred** to Phase 5 and later.

## Routes

| Route | Purpose |
| --- | --- |
| `/business/loyalty-cards` | Loyalty Campaigns Dashboard (KPIs, quota bar, search/filters, Grid/List toggle, pagination) |
| `/business/loyalty-cards/create` | 6-step Loyalty Card Designer Wizard with live preview |
| `/business/loyalty-cards/:id` | Campaign detail view, card preview, reward rules, assigned branches, version snapshots, lifecycle log |
| `/business/loyalty-cards/:id/edit` | Edit draft, paused, or non-material metadata of published campaigns |
| `/business/loyalty-cards/:id/preview` | Dedicated full-frame preview (Mobile / Wide frame, Empty / Partial / Completed simulation) |

## Architecture & Modular Files

- **Types & Presets**
  - `src/types/loyalty.ts`: Strict TypeScript interfaces for campaigns, design, stamps, rewards, branches, versions, events, and permissions.
  - `src/config/loyaltyThemes.ts`: 10 built-in design theme presets (design configuration only — never seeded as fake campaigns), stamp count presets (`3–30`), 12 stamp icons, and 4 stamp shapes.
- **Services & Repository**
  - `src/services/loyalty/loyaltyValidationService.ts`: Plain-text sanitization, HEX validation, WCAG 2.1 contrast ratio, PHP currency formatting (`Intl.NumberFormat('en-PH')`), Asia/Manila date formatting, effective status derivation (`expired`), step validators, and material rule diff checks.
  - `src/services/loyalty/loyaltyPermissionService.ts`: Role-based permission checks built on `resolveActorBusinessAccess` (`loyalty.view`, `loyalty.create`, `loyalty.edit`, `loyalty.publish`, `loyalty.pause`, `loyalty.archive`, `loyalty.duplicate`, `loyalty.assign_branches`).
  - `src/services/loyalty/loyaltySubscriptionService.ts`: Dynamic plan limit evaluation read from Phase 2 `adminStore` (`max_campaigns`, `max_branches`, eligibility status, and Starter premium-theme gating).
  - `src/services/loyalty/loyaltyCampaignRepository.ts`: Dual-mode persistence layer (`local` vs `supabase`). Never falls back silently from Supabase errors to `localStorage`. Local mode caps campaign logo previews at 350 KB; Supabase Storage supports up to 2 MB.
  - `src/services/loyalty/loyaltyCampaignService.ts`: Full lifecycle service enforcing tenant isolation, duplicate publish prevention, published material-rule locks, immutable version snapshots, audit log mirroring, and owner notifications.
  - `src/hooks/useLoyaltyCampaigns.ts`: Reactive hook synchronizing UI state with repository updates.
- **UI Components (`src/components/loyalty/`)**
  - `CampaignStatusBadge.tsx`, `StampGridPreview.tsx`, `LoyaltyCardPreview.tsx`, `CardColorPicker.tsx`, `CardThemeSelector.tsx`, `StampIconSelector.tsx`, `RewardConfigurationForm.tsx`, `BranchAssignmentSelector.tsx`, `CampaignDialogs.tsx`, `LoyaltyCampaignCard.tsx`.

## 6-Step Wizard Flow

1. **Campaign Info**: Name, description, optional unique internal reference, and Asia/Manila validity schedule (`No expiration` toggle or start/end dates).
2. **Card Branding**: 10 theme presets (with plan gating), custom HEX colors + WCAG contrast warning, background style, corner radius, logo placement, and campaign logo upload/removal.
3. **Stamp Design**: `3–30` stamps (quick presets + custom input), 12 icons (including Business Logo), 4 shapes (including CSS clip-path hexagon), size, spacing, grid columns, and stamp numbering.
4. **Reward Setup**: 5 reward types (`free_product`, `free_service`, `fixed_discount`, `percentage_discount`, `custom_reward`) with conditional PHP / `%` fields, validity days, minimum purchase, eligibility, exclusions, and T&Cs.
5. **Branch Assignment**: `all_active` snapshot, `selected`, or `single` mode with inactive branches disabled.
6. **Review & Publish**: Summary verification, final live preview, Draft save, or atomic Publish confirmation dialog.

## Campaign Lifecycle & Immutability

- **Draft**: Fully editable; does not consume active campaign slots.
- **Published**: Consumes one active slot (`max_campaigns`); stamp count, reward type/amount, minimum purchase, validity days, and eligibility rules are locked to protect future customer fairness. Duplicate into a new draft to change reward rules.
- **Paused**: Consumes one active slot; editable (material rule edits generate a new immutable version snapshot) and resumable if non-expired.
- **Expired**: Derived dynamically from `ends_at` (UTC timestamp comparison) for published/paused campaigns; read-only, duplicatable.
- **Archived**: Soft-archived, frees active quota slot, read-only, duplicatable.

## Data Mode Transparency

When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not configured, the dashboard explicitly displays **Local Development Storage** mode (`sulitngani_loyalty_campaigns_v1`). When configured, it reads and writes exclusively against hosted Supabase tables and the `publish_loyalty_campaign` RPC.
