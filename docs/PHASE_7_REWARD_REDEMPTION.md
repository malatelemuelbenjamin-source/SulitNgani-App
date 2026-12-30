# Phase 7: Reward Redemption & Card Completion Engine

## Overview
Phase 7 completes the core SulitNgani loyalty loop (**Stamp → Card Complete → Reward Unlock → Claim QR → Redemption Receipt → Optional Repeat Cycle**).

## Scope (Phase 7 Only)
- Automatic reward unlocking when verified ledger stamps reach `required_stamps`.
- Immutable `reward_snapshot` preserved per wallet card cycle (campaign edits never alter already-earned rewards).
- Dedicated single-use Reward Claim QR sessions (`snr_` prefix, 60-second TTL, SHA-256 hash storage only, manual 8-char backup code).
- Strict QR separation: `snq_` (Stamp QR) and `snr_` (Reward Claim QR) are mutually rejected by the opposite scanner.
- Immutable append-only redemption ledger (`REWARD_REDEEMED`, `REWARD_REVERSED`).
- Authorized compensating reversals (never deletes originals, never restores stamps).
- Optional repeat loyalty cycles (`allow_repeat_cycles`) preserving Cycle 1 history permanently.
- Granular Phase 7 RBAC permissions (`rewards.view`, `rewards.verify`, `rewards.redeem`, `rewards.history`, `rewards.reverse`).

## Out of Scope
Coupons, promo campaigns, referrals/commissions, automated billing, payment gateways, marketplace checkout, delivery booking, advanced analytics (Phase 9), nationwide discovery, and AI recommendations.
