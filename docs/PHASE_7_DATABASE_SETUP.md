# Phase 7: Supabase Database Setup

## Incremental Migration
Run **after** `20261230000007_phase6_stamp_engine.sql` (do not modify migrations `000001`–`000007`):

- `supabase/migrations/20261230000008_phase7_reward_redemption.sql`

## Schema Additions
- Seeds 5 permissions (`rewards.view`, `rewards.verify`, `rewards.redeem`, `rewards.history`, `rewards.reverse`) and activates legacy `redeem_rewards`.
- Extends `customer_notifications_notification_type_check` with `reward_unlocked`, `reward_redeemed`, `reward_reversed`, `reward_expired`.
- Adds `cycle_number` and `previous_wallet_card_id` to `customer_wallet_cards` and replaces the unique constraint with `(customer_id, campaign_id, cycle_number)`.
- Creates tables with strict RLS: `loyalty_rewards`, `loyalty_reward_claim_sessions` (hashes only), and append-only `loyalty_reward_redemptions` (update/delete blocked by trigger).
- Adds trigger `trg_sync_reward_on_stamp_tx` to automatically create/unlock `loyalty_rewards` and notify customers when stamps complete a card.
- Adds 11 security-definer RPCs with `set search_path = public` and `grant execute to authenticated`.

## Status
Live hosted Supabase execution is **PENDING** until live project credentials are configured and migrations are applied.
