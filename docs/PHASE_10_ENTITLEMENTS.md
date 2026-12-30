# SulitNgani — Phase 10: Entitlements, Limits & Rollout Policy

## Centralized Entitlement Engine
All resource and feature checks flow through `src/services/billing/entitlementService.ts`:
- **Resource Limits**: `branches`, `staff` (active + invited + unexpired pending invites), `loyalty_campaigns`, `promotions`, `referral_campaigns`.
- **Feature Flags**: `loyalty_cards`, `digital_stamps`, `reward_redemption`, `coupons`, `promotions`, `referrals`, `analytics_access`, `advanced_reports`, `report_export`, `custom_branding`.

## Rollout Migration Policy
To avoid silently locking out existing businesses during Phase 10 adoption, `billing_settings.rollout_mode` supports two explicit modes:
- `grandfathered_advisory` (default): Unassigned businesses retain advisory access with an upgrade reminder banner.
- `enforce_all`: Strict plan enforcement for every business (requires an active `TRIAL`, `ACTIVE`, or `GRACE_PERIOD` subscription).

## Downgrades & Expiration Safety
- Downgrades evaluate live resource counts via `evaluateDowngradeCompatibility()` and list excess items and disabled features.
- Changes are scheduled at renewal.
- **Zero data deletion**: Expiring or downgrading a subscription never deletes branches, staff history, loyalty cards, coupons, referrals, or customer rewards.

## Role Permissions
- **Business Owner**: `billing.view`, `billing.manage` (own business only; NEVER admin approval permissions).
- **Staff / Cashier / Branch Manager / Viewer**: No billing access by default.
- **Super Admin**: `billing.plans.manage`, `billing.payments.review`, `billing.payments.approve`, `billing.subscriptions.manage`, `billing.reports.view`, `billing.audit.view`.
