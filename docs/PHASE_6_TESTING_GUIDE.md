# Phase 6 — Testing Guide

## Automated Verification Commands
```bash
# Type check / lint
npm run lint

# Production build
npm run build

# Unit & local integration test suites
npx tsx --test tests/phase4_loyalty.test.ts
npx tsx --test tests/phase5_customer_wallet.test.ts
npx tsx --test tests/phase6_stamp_engine.test.ts
```

## Covered Automated Scenarios (`tests/phase6_stamp_engine.test.ts`)
- Single-use opaque QR session generation, SHA-256 hash-only storage, and automatic prior-session revocation
- Customer ownership enforcement and explicit session revocation
- Invalid, expired, cross-business, cross-branch, and unauthorized staff role rejection
- Short-lived manual backup code normalization and validation
- Single-use consumption, idempotent replay safety, and duplicate receipt reference blocking
- Non-consumption of QR sessions when validation fails (e.g., minimum purchase PHP not met)
- Campaign lifecycle guards (paused, archived, expired) and completed-card stamping lock
- Wallet progress synchronization and customer notifications (`stamp_added`, `card_completed`, `stamp_reversed`)
- Authorized compensating reversal, duplicate reversal blocking, and original record preservation
- Cross-tenant and cross-customer history isolation, staff login routing (`/business/scanner`), and safe export exclusion of QR sessions

## Manual QA Checklist (When Live Supabase Is Connected)
1. Apply migrations `000001`–`000007` in order.
2. Verify `pgcrypto` is enabled and all 7 Phase 6 RPCs execute with `authenticated` only.
3. Run concurrent double-submit requests against `issue_loyalty_stamp` and confirm only one succeeds.
4. Test mobile camera scanning (rear camera + torch toggle) and manual code fallback on iOS Safari and Android Chrome.
