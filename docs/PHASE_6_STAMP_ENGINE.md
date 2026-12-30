# Phase 6 — Digital Stamp Engine

## Architecture
The Phase 6 stamp engine is built around an **append-only immutable ledger** (`loyalty_stamp_transactions`). Card progress (`collected_stamps`, `progress_percentage`, `is_completed`) is always computed dynamically from the net sum of `stamp_delta` ledger entries (`+1` for `STAMP_ISSUED`, `-1` for `STAMP_REVERSED`).

## Core Rules
- **Single-Stamp Per Confirmation**: Every confirmed eligible transaction issues strictly `+1` stamp.
- **Idempotency**: Each confirmation session generates a fresh UUID `idempotency_key`. Replaying the same key returns the original committed transaction without adding another stamp.
- **Atomic Session Consumption**: A QR session is marked `consumed_at` only in the same atomic commit that inserts the `STAMP_ISSUED` ledger entry. Failed validations (minimum purchase, duplicate receipt ref, branch mismatch, paused campaign) never consume the customer's QR session.
- **Completed Card Protection**: Cards reaching `required_stamps` reject further QR generation and stamping. Phase 7 will handle reward redemption and card reset.
- **Authorized Reversals**: Only roles with `stamps.reverse` (Business Owner, Branch Manager) may append a compensating `STAMP_REVERSED` row with a required audit reason (≥ 5 characters). Original entries are never deleted, and duplicate reversals or negative balances are strictly blocked.
- **Purchase Verification Honesty**: Staff-entered PHP purchase amounts and receipt references are clearly labeled as not independently verified by a POS terminal or payment processor.

## Notifications
- `stamp_added` — sent to the customer on every committed `+1` stamp.
- `card_completed` — sent when a card reaches `required_stamps`.
- `stamp_reversed` — sent when an authorized reversal entry is appended.
