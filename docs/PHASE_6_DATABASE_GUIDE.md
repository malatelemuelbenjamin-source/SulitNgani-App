# Phase 6 — Database & Security Guide

Migration file: `supabase/migrations/20261230000007_phase6_stamp_engine.sql`  
Run **after** migrations `000001` through `000006`.

## Tables Added
1. **`public.loyalty_qr_sessions`**
   - Stores SHA-256 `token_hash` and `manual_code_hash` only (never raw tokens).
   - Indexed on active `(wallet_card_id, created_at desc)`, `(customer_id, created_at desc)`, and `(expires_at)`.
   - RLS: Customers can `SELECT` only their own rows. Zero direct client writes.
2. **`public.loyalty_stamp_transactions`**
   - Append-only ledger with `constraint uq_stamp_tx_idempotency unique (business_id, idempotency_key)`.
   - Partial unique index `uq_stamp_single_reversal` prevents duplicate reversal of the same issued entry.
   - Partial unique index `uq_stamp_business_purchase_ref` blocks duplicate receipt references per business.
   - Trigger `trg_prevent_stamp_tx_update` raises an exception on any `UPDATE` or `DELETE`.
   - RLS: Customers read own rows; Business Owners and authorized staff read only their business and assigned branches. Zero direct client writes.

## Security-Definer RPCs (`set search_path = public`)
- `create_customer_qr_session(p_wallet_card_id uuid)`
- `revoke_customer_qr_session(p_session_id uuid)`
- `validate_customer_qr_session(p_token_or_code text, p_input_type text, p_branch_id uuid)`
- `issue_loyalty_stamp(...)` — uses `FOR UPDATE` row locking on QR session & wallet card.
- `reverse_loyalty_stamp(p_original_transaction_id uuid, p_reason text)` — locks wallet card row.
- `get_customer_stamp_history(p_wallet_card_id uuid default null)`
- `get_business_stamp_history(...)`
- Updated `get_my_wallet_cards()` — computes real `collected_stamps`, `progress_percentage`, and `is_completed` from `loyalty_stamp_transactions`.

## Permissions Seeded
`scanner.access`, `scanner.validate`, `stamps.issue`, `stamps.history.view`, `stamps.reverse`, `stamps.audit.view`.
