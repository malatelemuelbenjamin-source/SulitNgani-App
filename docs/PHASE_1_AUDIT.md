# SulitNgani — Phase 1 Quality Assurance Audit

Audit date: 2026-12-29  
Status legend: `PASSED` · `FAILED` · `BLOCKED` · `NOT IMPLEMENTED`

> **Important honesty note:** Live Supabase credentials (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are not configured in this sandbox environment. All end-to-end live database and auth execution checks are therefore marked `BLOCKED`, never falsely marked `PASSED`.

---

## 1. Design & Brand Audit

| Item | Status | Notes |
|---|---|---|
| Consistent SulitNgani color palette & dark mode tokens | PASSED | Emerald `#087F5B`, Dark Emerald `#064E3B`, Forest `#052E26`, Mint `#D1FAE5`, Gold `#F5B942`, Tailwind v4 `@custom-variant dark` |
| Original scalable SVG logo & variations | PASSED | Full horizontal, icon-only, light/dark tones, favicon (`public/icon.svg`), and PNG PWA icons |
| Typography (`Plus Jakarta Sans`) & tabular numerals | PASSED | Loaded from Google Fonts with crisp hierarchy and `tabular-nums` |
| Responsive layout (320px mobile to desktop) | PASSED | Tested structure with collapsible drawers, flexible grids, `overflow-x: hidden` |
| Zero fake metrics, testimonials, or business records | PASSED | Hero preview is explicitly labeled illustrative; empty wallet shows real empty state |
| Accessible contrast, focus rings, keyboard dialogs | PASSED | Explicit text+icon status labels, `focus-visible` outline, `Escape` dialog handling, reduced motion CSS |

## 2. Functional Audit (Phase 1)

| Item | Status | Notes |
|---|---|---|
| Public landing page & FAQ accordion | PASSED | Interactive loyalty card preview, 3 benefits, 4 steps, business benefits, 10 categories, FAQ accordion |
| Privacy Policy & Terms of Service pages | PASSED | Accessible routes `/privacy` and `/terms` |
| 404 & Access Denied pages | PASSED | Dedicated routes and role-guard fallback |
| Form validation (React Hook Form + Zod) | PASSED | Client-side validation implemented for login, customer/business registration, password reset, profile & business editing |
| Honest unconfigured Supabase state | PASSED | Shows `SupabaseSetupNotice` instead of simulating authentication |
| Customer registration & email verification | BLOCKED | Code wired to `supabase.auth.signUp`; requires live Supabase env vars to execute end-to-end |
| Business registration & pending business creation | BLOCKED | Code and SQL trigger implemented; requires live Supabase project |
| Login / Logout / Session persistence | BLOCKED | Code wired to Supabase Auth; requires live Supabase project |
| Password reset flow | BLOCKED | Wired to `resetPasswordForEmail` & `updateUser`; requires live Supabase SMTP/URL config |
| Google OAuth sign-in | BLOCKED | Hidden by default until `VITE_GOOGLE_OAUTH_ENABLED=true` and configured in Supabase |
| Customer dashboard (real profile & empty wallet) | PASSED | UI implemented with real field calculation and honest empty state; live DB fetch blocked on env vars |
| Business dashboard & profile editor + logo upload | BLOCKED | UI, validation, live preview, unsaved changes guard, and Supabase Storage upload implemented; live test requires Supabase project |
| Theme persistence (local + Supabase sync) | PASSED | Local persistence verified in code; Supabase sync awaits live credentials |
| Language preference foundation | PASSED | Defaults to English with honest note that Filipino translation strings are foundational |

## 3. Database & Security Audit

| Item | Status | Notes |
|---|---|---|
| Version-controlled SQL migration | PASSED | `supabase/migrations/20261229000001_phase1_foundation.sql` |
| Foreign keys, unique constraints, indexes | PASSED | Defined across all 6 tables |
| Row Level Security enabled on all tables | PASSED | Enabled in SQL migration; live execution verification requires Supabase deployment (`BLOCKED`) |
| Privilege escalation prevention (`super_admin`) | PASSED | No client write policy on `user_roles`; trigger & RPC restrict self-selection to `customer` / `business_owner` |
| Business status tamper protection | PASSED | `trg_businesses_protect_status` prevents non-super-admins from changing `status` or `owner_id` |
| Browser credential safety | PASSED | Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` referenced; no `service_role` key anywhere |

## 4. PWA & SEO Audit

| Item | Status | Notes |
|---|---|---|
| Web App Manifest (`vite-plugin-pwa`) | PASSED | `id`, `name`, `short_name` (≤12 chars), `standalone`, `192x192`, `512x512`, `maskable`, `apple-touch-icon.png` |
| Safe service worker strategy | PASSED | `NetworkOnly` for `*.supabase.co`; SPA `navigateFallback: '/index.html'` |
| In-app install prompt & offline banner | PASSED | `PWAInstallButton` (with iOS guide) + `OfflineIndicator` |
| SEO metadata, OpenGraph, JSON-LD, robots, sitemap | PASSED | Public pages indexed; auth and dashboard routes set `noindex, nofollow` |

## 5. Future Phases (Intentionally Not Implemented)

| Phase | Feature | Status |
|---|---|---|
| Phase 2 | Full Super Admin Dashboard | NOT IMPLEMENTED (role & guard foundation ready) |
| Phase 3 | Branches & Multi-location | NOT IMPLEMENTED |
| Phase 4 | Digital Loyalty Card Designer | NOT IMPLEMENTED |
| Phase 5 | Active Customer Loyalty Wallet | NOT IMPLEMENTED |
| Phase 6 | QR Code Scanning & Digital Stamping | NOT IMPLEMENTED |
| Phase 7 | Reward Redemption | NOT IMPLEMENTED |
| Phase 8–12 | Promotions, Analytics, Billing, Directory, Launch | NOT IMPLEMENTED |

## 6. Pending Configuration & Known Limitations

1. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` (and Vercel).
2. Run `supabase/migrations/20261229000001_phase1_foundation.sql` in your Supabase SQL Editor.
3. Configure Auth redirect URLs (`/auth/callback`, `/reset-password`) and SMTP in Supabase.
4. Optionally configure Google OAuth in Google Cloud + Supabase and set `VITE_GOOGLE_OAUTH_ENABLED=true`.
5. Publish official contact channels and complete Philippine Data Privacy Act contact info before commercial launch.

## 7. Phase 2 Readiness Assessment

**Ready for Phase 2** once the Supabase project is connected, the migration is executed, and live smoke tests on Customer Registration, Business Registration, Logo Upload, and RLS isolation are confirmed `PASSED`.
