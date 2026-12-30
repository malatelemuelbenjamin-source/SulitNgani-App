# Phase 5: Testing Guide

## Automated Test Suite

Run both regression and Phase 5 suites with Node's built-in test runner via `tsx`:

```bash
npx tsx --test tests/phase4_loyalty.test.ts
npx tsx --test tests/phase5_customer_wallet.test.ts
```

### Covered Scenarios in `tests/phase5_customer_wallet.test.ts`
1. Customer registration schema validation (required municipality, optional barangay/phone).
2. Customer profile create/update, onboarding completion, and preferences persistence.
3. Public discovery safety (draft/paused/expired/archived/inactive/rejected excluded; private `email` and `owner_id` omitted).
4. Atomic wallet enrollment starting at `0` stamps and duplicate enrollment rejection.
5. Rejection of draft, paused, expired, archived, unassigned-branch, inactive-business, and rejected-business enrollments.
6. Cross-customer wallet isolation.
7. Immutable campaign version snapshot integrity after live campaign modifications.
8. Notification creation, unread counts, mark read, and mark-all-read isolation.
9. Unauthorized role enrollment block and privileged role self-assignment guard.
10. Honest account deletion request logging without automatic erasure and duplicate pending prevention.

## Manual Checks (Hosted Supabase Pending Credentials)
- Apply migrations `000001` through `000006` on a Supabase project.
- Verify RLS blocks cross-customer `SELECT`/`UPDATE` on `customer_profiles`, `customer_wallet_cards`, `customer_notifications`, and `customer_deletion_requests`.
- Verify `anon` cannot query `loyalty_campaigns` drafts directly, while public views expose only eligible published campaigns.
- Test `customer-avatars` upload limit (`2 MB`) and folder-owner isolation.
