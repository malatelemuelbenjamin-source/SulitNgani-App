# Phase 9: Customer Insights & Cohort Retention

## Qualifying Events
A customer is counted as active when they complete at least one valid, non-reversed event:
1. Non-archived digital loyalty card enrollment
2. Net-valid digital stamp issuance (`STAMP_ISSUED` not reversed)
3. Net-valid reward redemption (`REWARD_REDEEMED` not reversed)
4. Non-cancelled digital coupon claim
5. Net-valid digital coupon redemption (`COUPON_REDEEMED` not reversed)

## New vs Returning Segmentation
- **New Customer**: First-ever qualifying event at this business occurred inside the selected date range.
- **Returning Customer**: Active during the selected date range with a first-ever qualifying event strictly before the range started.
- **Engagement Rate**: Active customers in period divided by all-time unique customers (`0%` when denominator is `0`).

## Monthly Retention Cohorts (M0–M5)
- Customers are grouped by their first-ever qualifying event month in `Asia/Manila`.
- **Incomplete Period Handling**: Future observation months return `retentionRate: null` (`Pending`) rather than misleading `0%` churn. Ongoing current-month cells after `M0` are labeled `in progress`.
