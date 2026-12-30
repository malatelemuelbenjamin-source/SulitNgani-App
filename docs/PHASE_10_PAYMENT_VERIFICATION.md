# SulitNgani — Phase 10: Manual Payment Verification Workflow

## Supported Manual Channels
- GCash
- Maya
- Bank Transfer
- Other Admin-Configured Method

## Submission & Duplicate Prevention
1. Business owner selects plan, billing cycle (`monthly` / `annual`), and intent (`activation` | `renewal` | `upgrade`).
2. Flat-rate manual charge calculation is displayed (no automatic proration).
3. Owner submits reference number, payment date, submitted amount, optional note, and optional private proof screenshot (PNG/JPG/WebP, max 5 MB).
4. Duplicate active/pending/approved reference numbers for the same payment method are rejected.
5. Proof images are stored privately (`private/payment-proofs/{business_id}/{submission_id}/{filename}`) and are restricted to the owning business owner and authorized Super Admin.

## Status Transitions
`PENDING` → `UNDER_REVIEW` → `APPROVED` | `REJECTED` | `CANCELLED` (terminal).

## Atomic, Idempotent Approval
`approvePaymentSubmission()` (local) and `public.approve_subscription_payment(...)` (Supabase RPC with `FOR UPDATE` row lock) perform:
1. Verify authorized Super Admin.
2. Verify payment is `PENDING` or `UNDER_REVIEW` and has no prior `approval_idempotency_key`.
3. Verify `submitted_amount >= expected_amount` in integer centavos.
4. Activate/renew/upgrade subscription using the immutable `SubscriptionPlanVersion` snapshot.
5. Create an immutable `SubscriptionBillingPeriod` confirmation record (explicitly labeled **NOT an official BIR tax invoice**).
6. Append immutable audit ledger events (`PAYMENT_APPROVED` + lifecycle event).
7. Emit deduplicated in-app notifications.

## Rejection
Requires a mandatory reason (minimum 5 characters), leaves the subscription unchanged, logs `PAYMENT_REJECTED`, and notifies the business owner.
