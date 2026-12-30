# SulitNgani Phase 8 — Digital Coupon Engine

## Strict 3-Way QR Token Separation
Every SulitNgani QR session uses a dedicated prefix and independent validator to prevent accidental cross-mode scanning:
- `snq_` — Digital Stamp QR (`src/services/stamp/qrScannerService.ts`)
- `snr_` — Loyalty Reward Claim QR (`src/services/reward/rewardClaimService.ts`)
- `snc_` — Digital Coupon Redemption QR (`src/services/promotion/couponService.ts`)

Cross-prefix tokens are rejected immediately with clear guidance telling staff which scanner mode to select.

## Single-Use Claim Sessions
- Validity: `60` seconds with live countdown and refresh/cancel controls.
- Storage: **SHA-256 hashes only** (`token_hash`, `manual_code_hash`). Raw `snc_` tokens and 8-character manual backup codes are returned once and never persisted or exported.
- Generating a new QR revokes any prior unconsumed active session for the same coupon.

## Redemption & Compensating Reversals
- `redeemDigitalCoupon` checks actor RBAC (`coupons.redeem`), active branch assignment, promotion branch eligibility, coupon expiration/pause policy, minimum purchase requirement, daily/total limits, and idempotency key.
- Writes an immutable `COUPON_REDEEMED` entry to `coupon_redemption_transactions`.
- SulitNgani records promotional discounts only and does **not** process purchase payments.
- Authorized staff (`coupons.reverse`, e.g., Business Owner / Branch Manager) can issue a single compensating `COUPON_REVERSED` entry with a mandatory documented reason (`>= 5` characters). Original transactions are never deleted.

## 3-Mode Counter Scanner
Located at `/business/coupons/redeem`:
- `Issue Digital Stamp` (guarded by `ScannerPermissionGuard`)
- `Redeem Loyalty Reward` (guarded by `RewardPermissionGuard`)
- `Redeem Digital Coupon` (guarded by `PromotionPermissionGuard`)

The mode switcher sits outside the guards so staff can switch cleanly to the mode they are authorized to use.
