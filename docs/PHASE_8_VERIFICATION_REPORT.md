# SulitNgani Phase 8 — Verification Report

**Date**: 2026-12-30  
**Environment**: Local Development Mode (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` unset)

## Automated Test Results
- `tests/phase4_loyalty.test.ts`: **10/10 PASS**
- `tests/phase5_customer_wallet.test.ts`: **10/10 PASS**
- `tests/phase6_stamp_engine.test.ts`: **5/5 PASS**
- `tests/phase7_reward_redemption.test.ts`: **20/20 PASS**
- `tests/phase8_promotions_referrals.test.ts`: **32/32 PASS**

**Total**: **77/77 PASS**

## A–X Verification Matrix

| Area | Check | Local Mode | Hosted Supabase |
|---|---|---|---|
| A | Promotion draft creation & validation | PASS | PENDING |
| B | Invalid percentage / fixed discount rejection | PASS | PENDING |
| C | Incomplete publish rejection | PASS | PENDING |
| D | Publish lifecycle (`DRAFT -> SCHEDULED|ACTIVE`) + version snapshot | PASS | PENDING |
| E | Pause / resume / archive transitions | PASS | PENDING |
| F | Public discovery & municipality/category/type filters | PASS | PENDING |
| G | Draft / paused / expired claim blocking | PASS | PENDING |
| H | Total quantity limit -> `SOLD_OUT` | PASS | PENDING |
| I | Per-customer duplicate claim prevention | PASS | PENDING |
| J | Immutable `promotion_snapshot` preserved after edit | PASS | PENDING |
| K | Customer isolation (cross-customer claim QR blocked) | PASS | PENDING |
| L | Single-use `snc_` QR session (60s TTL, hash-only storage) | PASS | PENDING |
| M | Session refresh/cancel invalidates prior token | PASS | PENDING |
| N | Strict 3-way QR separation (`snq_` / `snr_` / `snc_`) | PASS | PENDING |
| O | RBAC enforcement (`viewer` blocked, `cashier` redeem, `manager` reverse) | PASS | PENDING |
| P | Branch authorization & eligibility enforcement | PASS | PENDING |
| Q | Expired QR session rejection | PASS | PENDING |
| R | Minimum purchase check, cap, and PHP rounding | PASS | PENDING |
| S | Atomic coupon redemption + immutable ledger | PASS | PENDING |
| T | Idempotent replay & duplicate redemption prevention | PASS | PENDING |
| U | Authorized compensating reversal (single reversal, reason >= 5 chars) | PASS | PENDING |
| V | Referral anti-abuse (self, duplicate, circular blocked) & single reward issuance | PASS | PENDING |
| W | Local DB export (`sulitngani-local-v8`) omits `claim_sessions` & hashes | PASS | N/A |
| X | Real business metrics & Phase 1–7 regression compatibility | PASS | PENDING |

## Pending Manual / External Checks
- **Hosted Supabase Migration & RLS Execution**: `PENDING` (no live Supabase credentials in workspace).
- **Physical Mobile Camera QR QA**: `PENDING` (camera hardware/browser permission check required on mobile devices).
- **Phase 9 (Advanced Analytics)**: Not started (intentionally out of scope).
