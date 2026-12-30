# SulitNgani Phase 8 — Referral System

## Design Principles
- Non-cash promotional rewards only (`digital_coupon`, `loyalty_reward`, `promotional_discount`).
- No cash payouts, wallet top-ups, or multi-level commissions (MLM).
- One unique personal referral code per customer (`SULIT-XXXXXX`).

## Anti-Abuse Protections
- **Self-referral blocked**: Customers cannot apply their own code (enforced in service logic and SQL `CHECK` constraint).
- **Single attribution**: Each new customer can be attributed to only one non-rejected referral (`UNIQUE (referred_customer_id)` in PostgreSQL).
- **Circular referral blocked**: Prevents reciprocal `A -> B` and `B -> A` attribution.
- **Limit enforcement**: Enforces `max_referrals` per campaign and `per_customer_limit` per referrer.
- **Atomic single reward issuance**: Qualifying a referral transitions `PENDING -> QUALIFIED -> REWARDED` and issues the configured digital coupon once; duplicate qualification attempts are rejected.

## Workflows
- **Customer** (`/customer/referrals`, `/customer/referrals/history`): View/copy personal `SULIT-XXXXXX` code and shareable registration link, track Successful / Pending / Earned Rewards stats, apply a friend's referral code, and view history.
- **Business** (`/business/referrals`, `/business/referrals/:id`): Create referral campaigns, review pending attributions, qualify and issue configured rewards with a verified reference, or reject with a documented reason (`>= 5` characters).
