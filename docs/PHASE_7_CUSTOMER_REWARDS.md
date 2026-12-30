# Phase 7: Customer Rewards Center Guide

## Routes
- `/customer/rewards` — Rewards Center with status filters (`All`, `Available`, `Claim Active`, `Locked`, `Redeemed`, `Expired`).
- `/customer/rewards/:id` — Reward Detail view showing snapshot terms, eligible branches, receipt reference, and **Start Next Cycle** action.
- `/customer/rewards/:id/claim` — Single-use `snr_` Claim QR screen with 60-second countdown, manual backup claim code, Refresh QR, and Cancel Claim.
- `/customer/rewards/:id/history` — Immutable redemption and reversal ledger entries for a reward.

## Wallet Integration
- `CustomerCardDetailPage` (`/customer/wallet/:id`) surfaces `RewardUnlockedBanner` and **Claim Reward** when a card is completed and its reward is available, or **View Reward / Next Cycle** once redeemed.
- `CustomerDashboardPage` displays a real `Available Rewards` KPI card linking to `/customer/rewards`.
- `CustomerSidebar` and `CustomerBottomNavigation` provide direct Rewards navigation, with a mobile header Notifications bell in `CustomerLayout`.
