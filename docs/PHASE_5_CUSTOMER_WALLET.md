# Phase 5: Digital Loyalty Wallet Architecture

## Reusing Phase 4 Loyalty Card Rendering

Customer wallet cards reuse the existing Phase 4 `LoyaltyCardPreview` component with backward-compatible props:
- `collectedStampsOverride={0}` — disables simulation mode and displays verified progress only (`0` in Phase 5).
- `showModeControls={false}` — hides designer preview simulation toggles.

## Enrollment & Snapshot Integrity

When a customer enrolls via `enrollCustomerInCampaign()`:
1. Authorization (`customer.wallet.enroll`) and account status (`!= 'suspended'`) are verified.
2. Campaign status must be `published` and not expired (`no_expiration` or `ends_at >= now()`).
3. Business must be `active` with no `rejected` or `correction_requested` verification state.
4. At least one active assigned branch must exist.
5. Duplicate `(customer_id, campaign_id)` enrollments are rejected.
6. The latest immutable `loyalty_campaign_versions` snapshot (`campaign_version_id`, `campaign_version_number`) is referenced so future business edits never silently alter an enrolled customer's reward rules.
7. A `card_added` customer notification is recorded. Zero stamps are issued.

## Honest Metrics
- `Completed Cards` and `Available Rewards` remain `0` until Phase 6 stamp issuance and redemption tables exist.
- No fake accounts, businesses, campaigns, or progress values are ever seeded.
