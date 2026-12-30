# Phase 9: Loyalty, Promotion & Referral Analytics

## Net Ledger Integrity
- **Net Stamps Issued** = gross `STAMP_ISSUED` minus `STAMP_REVERSED`.
- **Net Rewards Redeemed** = gross `REWARD_REDEEMED` minus `REWARD_REVERSED`.
- **Net Coupons Redeemed** = gross `COUPON_REDEEMED` minus `COUPON_REVERSED`.
- **Net Recorded Discount Value** = gross recorded discount minus reversed discount (computed in integer centavos).

## 5-Stage Loyalty Conversion Funnel
Tracks enrolled wallet card cycles created on or before the selected period end:
1. **Enrolled**
2. **First Stamp** (`net >= 1`)
3. **Halfway** (`net >= ceil(required_stamps / 2)`)
4. **Completed** (reward unlocked)
5. **Reward Redeemed** (status `REDEEMED`)

## Claim-Cohort Conversion (Promotions)
Dashboard and reports strictly separate:
- **Claims in Period** — coupons with `claimed_at` in range.
- **Redemptions in Period** — net redemptions occurring inside range (even if claimed earlier).
- **Claim-Cohort Conversion** — percentage of coupons claimed in range that have been net-redeemed (`null` when claims = `0`).

## Referral Tracking Transparency
SulitNgani does not track outbound share-link clicks in Phase 8/9 and never fabricates click metrics. Qualification and reward rates use consistent period cohorts.
