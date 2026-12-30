# Phase 7: Business Redemption Scanner & History Guide

## Routes
- `/business/rewards/redeem` — Dual-mode counter scanner (**Issue Digital Stamp** / **Redeem Customer Reward**). Reuses Phase 6 `ScannerBranchSelector`, `ScannerCameraView`, and `ManualCodeEntry`.
- `/business/rewards/redemptions` — Real KPI metrics (`Available Rewards`, `Total Redeemed`, `Redeemed Today`, `This Month`, `Reversed`), branch totals, filters (search, branch, campaign, reward type, status, date range), and paginated ledger table.
- `/business/rewards/redemptions/:id` — Immutable redemption receipt view (`Asia/Manila` timestamp) with authorized **Reverse Redemption** workflow.

## Role Permissions Matrix
| Role | `rewards.view` | `rewards.verify` | `rewards.redeem` | `rewards.history` | `rewards.reverse` |
| --- | :---: | :---: | :---: | :---: | :---: |
| `business_owner` | Yes | Yes | Yes | Yes | Yes |
| `branch_manager` | Yes | Yes | Yes | Yes | Yes |
| `cashier` | Yes | Yes | Yes | Yes | No |
| `staff` | Yes | Yes | Yes | No | No |
| `viewer` | Yes | No | No | Yes | No |
