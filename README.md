# SulitNgani — Phase 1 through Phase 7

**"Ang Bawat Bili, May Reward!"**  
Digital Loyalty Cards for Local Businesses — starting across the six municipalities of Marinduque, Philippines.

## Included Modules

### Phase 1: Brand, Auth & Foundation
- Original SulitNgani brand identity, scalable SVG logo system, and light/dark/system design system (`Plus Jakarta Sans`)
- Responsive public landing page (`/`), Explore Directory (`/explore`), and legal pages
- Local-first functional database mode (`localStorage` + Web Crypto salted SHA-256 hashing) ready to migrate to Supabase when configured
- Supabase Auth & RLS SQL migrations (`supabase/migrations/`)
- Customer and Business dashboards, loyalty card designer, QR scanner, rewards, promotions, referrals, history, and analytics

### Phase 2: Enterprise Super Admin Dashboard
- 14 protected `/admin/*` routes with collapsible grouped sidebar navigation
- Real-data Platform Overview (`/admin/dashboard`) with 8 KPIs and interactive `recharts` visualizations
- Multi-filter Analytics (`/admin/analytics`) with CSV export (zero fabricated data)
- Businesses Directory & Detail pages with verification queue (`Platform Verified` workflow, rejection/correction reasons, status history)
- Users Directory & Detail pages with suspension controls protecting the last active Super Admin
- Provinces & Municipalities management (Marinduque + 6 municipalities pre-seeded)
- Configurable Subscription Plans & **Manual subscription management**
- In-app Platform Notification broadcasts, read-only Audit Logs, Platform Settings, and Admin Profile

### Phase 3: Business Management, Multi-Branch & Staff System
- Upgraded Business Dashboard (`/business/dashboard`) with collapsible grouped sidebar (`MAIN`, `MANAGEMENT`, `LOYALTY`, `SYSTEM`, `ACCOUNT`), active Branch Switcher, live KPIs, and plan usage meters
- 6-step draft-persistent Business Onboarding Wizard (`/business/onboarding`) submitting directly to the Super Admin verification queue
- Business Profile editor (`/business/profile`) with logo upload/removal, unsaved changes warning, live preview, and re-review trigger on verified identity edits
- Multi-Branch Management (`/business/branches`, `/new`, `/:id`, `/:id/edit`) enforcing unique branch codes, single main branch, optional coordinates, operating hours, and dynamic plan limits
- Staff Management, Single-Use Hashed Invitations, Branch Assignment, and Role Permission Matrix (`/business/staff`, `/invitations`, `/:id`, `/permissions`)
- Live Subscription & Limits view (`/business/subscription`), read-only Activity Logs (`/business/activity`), Notifications (`/business/notifications`), and Settings (`/business/settings`)

### Phase 4: Digital Loyalty Card Designer
- Loyalty Campaigns Dashboard (`/business/loyalty-cards`) with real KPIs, dynamic subscription quota bar, search/status/branch/sort filters, Grid/List toggle, pagination, and active data mode transparency
- 6-step Loyalty Card Designer Wizard (`/business/loyalty-cards/create`, `/:id/edit`) with live sticky desktop & collapsible mobile preview (`Empty` / `Partial` / `Completed` simulation)
- 10 theme presets (design only — never fake campaigns), custom HEX colors with WCAG 2.1 contrast warnings, logo upload/remove, `3–30` stamps, 12 icons, 4 shapes (incl. hexagon), and 5 conditional reward types
- Branch assignment (`all_active`, `selected`, `single`) blocking inactive/cross-tenant branches
- Campaign Detail (`/business/loyalty-cards/:id`) and Full-Frame Preview (`/business/loyalty-cards/:id/preview`) with version snapshots and lifecycle event history
- 8 active `loyalty.*` RBAC permissions, atomic publish lifecycle guards, material-rule lock on published campaigns, incremental Supabase migration (`20261230000005_phase4_loyalty_cards.sql`), and automated tests (`tests/phase4_loyalty.test.ts`)

### Phase 5: Customer Accounts & Digital Loyalty Wallet
- Customer registration with dynamic municipality selection and 5-step onboarding wizard (`/customer/onboarding`)
- Dedicated Customer Layout with desktop sidebar, mobile safe-area bottom navigation, and `My SulitNgani` dashboard (`/customer/dashboard`)
- Digital Loyalty Wallet (`/customer/wallet`, `/customer/wallet/:id`) reusing Phase 4 `LoyaltyCardPreview`
- Limited-scope Explore Businesses (`/customer/explore`), public-safe Business Detail (`/customer/businesses/:id`), and Campaign Enrollment Detail (`/customer/loyalty-cards/:id`) with atomic enrollment and immutable version snapshots
- Customer Notifications (`/customer/notifications`), Profile with avatar upload & honest account deletion request (`/customer/profile`), and Settings (`/customer/settings`)
- Incremental Supabase migration (`20261230000006_phase5_customer_wallet.sql`) and automated tests (`tests/phase5_customer_wallet.test.ts`)

### Phase 6: QR Scanning & Digital Stamp Engine
- Short-lived, single-use opaque customer QR sessions (`60s`) with SHA-256 hash-only storage and manual 8-character backup code (`/customer/wallet/:id/qr`)
- User-triggered mobile & desktop QR camera scanner (`html5-qrcode`) with rear camera preference, torch toggle, camera selector, permission recovery, and manual fallback (`/business/scanner`)
- Staff-scoped sidebar & role routing (`staff` → `/business/scanner`), mandatory active branch selection, and explicit **Confirm Digital Stamp** workflow with minimum-purchase PHP checks and honest purchase-verification disclaimer
- Immutable append-only stamp ledger (`loyalty_stamp_transactions`), idempotent single-stamp issuance, completed-card lock, authorized compensating reversals, and filtered audit history (`/business/scanner/history`, `/business/scanner/transactions/:id`, `/customer/wallet/:id/history`)
- Incremental Supabase migration (`20261230000007_phase6_stamp_engine.sql`) and automated tests (`tests/phase6_stamp_engine.test.ts`)

### Phase 7: Reward Redemption & Card Completion Engine
- Automatic reward unlocking with immutable `reward_snapshot` per wallet card cycle and deduplicated `reward_unlocked` notifications
- Dedicated single-use Reward Claim QR sessions (`snr_` prefix, `60s`, SHA-256 hash storage only, manual 8-char backup code) strictly separated from Stamp QR codes (`snq_`)
- Customer Rewards Center (`/customer/rewards`, `/:id`, `/:id/claim`, `/:id/history`) and optional repeat loyalty cycles (`Start Next Cycle`) preserving Cycle 1 history permanently
- Dual-mode Business Redemption Scanner (`/business/rewards/redeem`), real-metrics Redemptions Dashboard (`/business/rewards/redemptions`), and immutable receipt view with authorized compensating reversals (`/business/rewards/redemptions/:id`)
- Granular `rewards.*` RBAC permissions, incremental Supabase migration (`20261230000008_phase7_reward_redemption.sql`), and 20-scenario automated test suite (`tests/phase7_reward_redemption.test.ts`)

## Quick Start

```bash
npm install
npm run dev
```

To migrate to hosted Supabase later, copy `.env.example` to `.env.local`, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and apply the migrations in `supabase/migrations/` in numerical order (`000001` through `000008`).

## Documentation

- [Setup & Deployment Guide (Supabase, Google OAuth, GitHub, Vercel)](docs/SETUP.md)
- [Database Schema & RLS Guide](docs/DATABASE.md)
- [Phase 1 QA Audit Report](docs/PHASE_1_AUDIT.md)
- [Phase 2 QA Audit Report](docs/PHASE_2_AUDIT.md)
- [Phase 3 QA Audit Report](docs/PHASE_3_AUDIT.md)
- [Phase 4 Loyalty Card Designer](docs/PHASE_4_LOYALTY_CARD_DESIGNER.md)
- [Phase 4 Database Guide](docs/PHASE_4_DATABASE_GUIDE.md)
- [Phase 4 Testing Guide](docs/PHASE_4_TESTING_GUIDE.md)
- [Phase 4 Audit Report](docs/PHASE_4_AUDIT_REPORT.md)
- [Phase 5 Customer System](docs/PHASE_5_CUSTOMER_SYSTEM.md)
- [Phase 5 Customer Wallet](docs/PHASE_5_CUSTOMER_WALLET.md)
- [Phase 5 Database Guide](docs/PHASE_5_DATABASE_GUIDE.md)
- [Phase 5 Testing Guide](docs/PHASE_5_TESTING_GUIDE.md)
- [Phase 5 Audit Report](docs/PHASE_5_AUDIT_REPORT.md)
- [Phase 6 QR Scanner Guide](docs/PHASE_6_QR_SCANNER.md)
- [Phase 6 Digital Stamp Engine](docs/PHASE_6_STAMP_ENGINE.md)
- [Phase 6 Database Guide](docs/PHASE_6_DATABASE_GUIDE.md)
- [Phase 6 Testing Guide](docs/PHASE_6_TESTING_GUIDE.md)
- [Phase 6 Audit Report](docs/PHASE_6_AUDIT_REPORT.md)
- [Phase 7 Reward Redemption](docs/PHASE_7_REWARD_REDEMPTION.md)
- [Phase 7 Customer Rewards Guide](docs/PHASE_7_CUSTOMER_REWARDS.md)
- [Phase 7 Business Redemption Guide](docs/PHASE_7_BUSINESS_REDEMPTION.md)
- [Phase 7 Database Setup](docs/PHASE_7_DATABASE_SETUP.md)
- [Phase 7 Verification Report](docs/PHASE_7_VERIFICATION_REPORT.md)
- [Business Approval Workflow](docs/BUSINESS_APPROVAL_WORKFLOW.md)
- [Manual Subscription Management](docs/SUBSCRIPTION_MANAGEMENT.md)
- [Business Onboarding Guide](docs/BUSINESS_ONBOARDING.md)
- [Multi-Branch Management Guide](docs/BRANCH_MANAGEMENT.md)
- [Staff Invitations Guide](docs/STAFF_INVITATIONS.md)
- [Roles & Permissions Guide](docs/ROLES_AND_PERMISSIONS.md)
- [Subscription Plan Limits Guide](docs/SUBSCRIPTION_LIMITS.md)
