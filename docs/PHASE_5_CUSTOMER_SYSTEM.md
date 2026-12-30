# Phase 5: Customer System Guide

## Scope

Phase 5 adds the dedicated **Customer Accounts & Digital Loyalty Wallet** experience on top of Phases 1–4 without modifying Super Admin, Business Management, Multi-Branch, Staff, or Loyalty Card Designer workflows.

### Included Routes
- `/register/customer` — Customer registration with dynamic municipality selection (Marinduque seeded, scalable nationwide) and optional barangay/phone.
- `/customer/onboarding` — 5-step welcome & setup wizard (`Welcome` → `Personal Info` → `Location Selection` → `How Digital Loyalty Cards Work` → `Ready`) with skip support.
- `/customer/dashboard` — **My SulitNgani** overview showing real KPIs (Enrolled Cards, Active Campaigns, Completed Cards = `0`, Available Rewards = `0`), recently added wallet cards, and participating businesses.
- `/customer/wallet` — **My Loyalty Wallet** with Grid/List view toggle, search, business filter, status filter, and sort controls.
- `/customer/wallet/:id` — Full card detail reusing the Phase 4 `LoyaltyCardPreview` renderer (`collectedStampsOverride={0}`), version snapshot indicator, schedule, eligible branches, and terms.
- `/customer/explore` — Limited-scope discovery of active, eligible businesses with published non-expired campaigns.
- `/customer/businesses/:id` — Public-safe business profile, active branches, and published loyalty campaigns.
- `/customer/loyalty-cards/:id` — Campaign detail and atomic **Add to My Wallet** enrollment with confirmation dialog.
- `/customer/notifications` — Unread counter, individual mark-read, mark-all-read, and chronological history.
- `/customer/profile` — Full name, avatar upload/remove (`350 KB` local dev / `2 MB` Supabase Storage), email (read-only notice), municipality, barangay, optional phone, password update, and honest account deletion request logging.
- `/customer/settings` — Notification preference toggles, theme/language controls, active data mode notice, legal links, and logout.

### Strictly Deferred to Future Phases
- Transaction QR code generation & scanning
- Stamp issuance, manual stamp adjustments, and stamp history
- Reward / coupon redemption
- New referral systems, automated subscription billing, payment gateways, full marketplace, and transaction-based analytics
