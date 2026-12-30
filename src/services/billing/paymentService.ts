import type {
  BillingCycle,
  BusinessSubscription,
  PaymentMethodType,
  PaymentProofMetadata,
  SubscriptionBillingPeriod,
  SubscriptionPaymentSubmission,
} from '@/src/types/billing';
import { VALID_PAYMENT_TRANSITIONS } from '@/src/types/billing';
import {
  PAYMENT_CONFIRMATION_DISCLAIMER,
  addBillingCycleUtc,
  assertBusinessBillingAccess,
  assertSuperAdminBillingPermission,
  genBillingId,
  generateBillingPeriodRef,
  generatePaymentRefCode,
  isSuperAdminUser,
  readBillingLocalStore,
  writeBillingLocalStore,
} from '@/src/services/billing/billingStorage';
import { appendBillingAuditEvent } from '@/src/services/billing/billingAuditService';
import { emitBillingNotification } from '@/src/services/billing/billingNotificationService';
import { syncSubscriptionEntitlementsRecord } from '@/src/services/billing/entitlementService';
import { calculatePlanCharge } from '@/src/services/billing/subscriptionService';
import { fromCentavos, toCentavos } from '@/src/services/analytics/analyticsService';
import { readLocalDb } from '@/src/services/localDb';

const ALLOWED_PROOF_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB

export function validatePaymentProofInput(proof: {
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  private_data_url?: string;
}): void {
  if (!ALLOWED_PROOF_MIME_TYPES.includes(proof.mime_type.toLowerCase())) {
    throw new Error('Payment proof must be a PNG, JPG, or WebP image.');
  }
  if (proof.file_size_bytes <= 0 || proof.file_size_bytes > MAX_PROOF_BYTES) {
    throw new Error('Payment proof image must be between 1 byte and 5 MB.');
  }
  if (proof.private_data_url && !proof.private_data_url.startsWith('data:image/')) {
    throw new Error('Invalid payment proof image payload.');
  }
}

export function normalizePaymentRef(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

export interface SubmitManualPaymentInput {
  actorId: string;
  businessId: string;
  planId: string;
  billingCycle: BillingCycle;
  intent: 'activation' | 'renewal' | 'upgrade';
  paymentMethod: PaymentMethodType;
  paymentMethodLabel: string;
  paymentReferenceNumber: string;
  paymentDate: string; // YYYY-MM-DD
  submittedAmountPhp: number;
  proof?: {
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    private_data_url?: string;
  } | null;
  customerNote?: string;
}

/**
 * Submits a manual payment record for Super Admin verification.
 * Does NOT activate paid plans automatically.
 * Prevents duplicate payment reference numbers for non-rejected submissions.
 */
export function submitManualPayment(
  input: SubmitManualPaymentInput
): SubscriptionPaymentSubmission {
  const access = assertBusinessBillingAccess(input.actorId, input.businessId, 'billing.manage');
  const charge = calculatePlanCharge({
    businessId: input.businessId,
    planId: input.planId,
    billingCycle: input.billingCycle,
    intent: input.intent,
  });

  const normalizedRef = normalizePaymentRef(input.paymentReferenceNumber);
  if (normalizedRef.length < 4) {
    throw new Error('Payment reference number must be at least 4 characters.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paymentDate)) {
    throw new Error('Payment date must be a valid YYYY-MM-DD date.');
  }

  const submittedCentavos = toCentavos(input.submittedAmountPhp);
  if (submittedCentavos <= 0) {
    throw new Error('Submitted payment amount must be greater than PHP 0.');
  }

  const store = readBillingLocalStore();

  // Prevent duplicate active/approved/pending reference numbers for the same payment method
  const duplicate = store.payment_submissions.find(
    (p) =>
      p.payment_method === input.paymentMethod &&
      normalizePaymentRef(p.payment_reference_number) === normalizedRef &&
      p.status !== 'REJECTED' &&
      p.status !== 'CANCELLED'
  );
  if (duplicate) {
    throw new Error(
      `Duplicate payment reference "${normalizedRef}" has already been submitted (${duplicate.reference_code}).`
    );
  }

  const nowIso = new Date().toISOString();
  const submissionId = genBillingId();
  let proofMeta: PaymentProofMetadata | null = null;

  if (input.proof) {
    validatePaymentProofInput(input.proof);
    const safeFileName = input.proof.file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
    proofMeta = {
      // Private bucket path — never exposed as a public URL
      storage_path: `private/payment-proofs/${input.businessId}/${submissionId}/${safeFileName}`,
      file_name: safeFileName,
      mime_type: input.proof.mime_type,
      file_size_bytes: input.proof.file_size_bytes,
      private_data_url: input.proof.private_data_url,
      uploaded_at: nowIso,
    };
  }

  const existingSub = store.subscriptions.find((s) => s.business_id === input.businessId) || null;

  const submission: SubscriptionPaymentSubmission = {
    id: submissionId,
    reference_code: generatePaymentRefCode(submissionId),
    business_id: input.businessId,
    business_name_snapshot: access.businessName,
    subscription_id: existingSub?.id ?? null,
    plan_id: charge.plan_id,
    plan_code: charge.plan_code,
    plan_name: charge.plan_name,
    plan_version: charge.plan_version,
    billing_cycle: input.billingCycle,
    intent: input.intent,
    period_start_preview: charge.period_start,
    period_end_preview: charge.period_end,
    currency: 'PHP',
    expected_amount_php: charge.charge_amount_php,
    submitted_amount_php: fromCentavos(submittedCentavos),
    payment_method: input.paymentMethod,
    payment_method_label: input.paymentMethodLabel.trim() || input.paymentMethod,
    payment_reference_number: normalizedRef,
    payment_date: input.paymentDate,
    proof: proofMeta,
    customer_note: input.customerNote?.trim() || null,
    status: 'PENDING',
    submitted_by: input.actorId,
    submitted_by_name: access.actorName,
    submitted_at: nowIso,
    reviewed_by: null,
    reviewed_by_name: null,
    reviewed_at: null,
    review_note: null,
    rejection_reason: null,
    approval_idempotency_key: null,
    updated_at: nowIso,
  };

  store.payment_submissions.unshift(submission);

  appendBillingAuditEvent(store, {
    actorId: input.actorId,
    actorName: access.actorName,
    actorRole: access.actorRole,
    businessId: input.businessId,
    subscriptionId: existingSub?.id ?? null,
    paymentSubmissionId: submission.id,
    eventType: 'PAYMENT_SUBMITTED',
    previousState: null,
    newState: 'PENDING',
    reason: `Submitted ${submission.payment_method_label} ref ${normalizedRef} (${submission.reference_code})`,
    metadata: {
      expected_amount_php: submission.expected_amount_php,
      submitted_amount_php: submission.submitted_amount_php,
      plan_code: submission.plan_code,
      billing_cycle: submission.billing_cycle,
      has_proof: Boolean(proofMeta),
    },
    createdAt: nowIso,
  });

  emitBillingNotification(store, {
    userId: access.ownerId,
    businessId: input.businessId,
    eventType: 'payment_submitted',
    dedupKey: `payment_submitted:${submission.id}`,
    title: 'Manual Payment Submitted',
    message: `Payment ${submission.reference_code} for ${submission.plan_name} (${submission.payment_method_label}) is pending Super Admin verification.`,
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return submission;
}

export function markPaymentUnderReview(
  adminId: string,
  submissionId: string,
  reviewNote?: string
): SubscriptionPaymentSubmission {
  const admin = assertSuperAdminBillingPermission(adminId, 'billing.payments.review');
  const store = readBillingLocalStore();
  const idx = store.payment_submissions.findIndex((p) => p.id === submissionId);
  if (idx < 0) throw new Error('Payment submission not found.');

  const sub = store.payment_submissions[idx];
  if (!VALID_PAYMENT_TRANSITIONS[sub.status].includes('UNDER_REVIEW')) {
    throw new Error(`Payment in status ${sub.status} cannot be moved to UNDER_REVIEW.`);
  }

  const nowIso = new Date().toISOString();
  const updated: SubscriptionPaymentSubmission = {
    ...sub,
    status: 'UNDER_REVIEW',
    reviewed_by: admin.actorId,
    reviewed_by_name: admin.actorName,
    review_note: reviewNote?.trim() || sub.review_note,
    updated_at: nowIso,
  };
  store.payment_submissions[idx] = updated;

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: sub.business_id,
    subscriptionId: sub.subscription_id,
    paymentSubmissionId: sub.id,
    eventType: 'PAYMENT_UNDER_REVIEW',
    previousState: sub.status,
    newState: 'UNDER_REVIEW',
    reason: reviewNote?.trim() || 'Started payment verification review',
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return updated;
}

/**
 * Atomic, idempotent Super Admin payment approval:
 * 1. Validates authorized Super Admin
 * 2. Validates payment is PENDING or UNDER_REVIEW
 * 3. Validates submitted amount matches expected amount (in integer centavos)
 * 4. Marks payment APPROVED with idempotency key (prevents double approval / double extension)
 * 5. Activates, renews, or upgrades subscription using immutable plan snapshot
 * 6. Creates immutable SubscriptionBillingPeriod record
 * 7. Appends immutable billing audit events
 * 8. Emits deduplicated in-app notifications
 */
export function approvePaymentSubmission(params: {
  adminId: string;
  submissionId: string;
  reviewNote?: string;
  nowIso?: string;
}): {
  payment: SubscriptionPaymentSubmission;
  subscription: BusinessSubscription;
  billingPeriod: SubscriptionBillingPeriod;
} {
  const admin = assertSuperAdminBillingPermission(params.adminId, 'billing.payments.approve');
  const store = readBillingLocalStore();
  const pIdx = store.payment_submissions.findIndex((p) => p.id === params.submissionId);
  if (pIdx < 0) throw new Error('Payment submission not found.');

  const payment = store.payment_submissions[pIdx];
  if (payment.status === 'APPROVED' || payment.approval_idempotency_key) {
    throw new Error('This payment has already been approved and cannot be processed twice.');
  }
  if (!VALID_PAYMENT_TRANSITIONS[payment.status].includes('APPROVED')) {
    throw new Error(`Payment in status ${payment.status} cannot be approved.`);
  }

  // Exact integer-centavo amount verification
  if (toCentavos(payment.submitted_amount_php) < toCentavos(payment.expected_amount_php)) {
    throw new Error(
      `Submitted amount (PHP ${payment.submitted_amount_php}) is less than expected amount (PHP ${payment.expected_amount_php}). Reject with reason instead.`
    );
  }

  const planVersion =
    store.plan_versions.find(
      (v) => v.plan_id === payment.plan_id && v.version_number === payment.plan_version
    ) || store.plan_versions.find((v) => v.plan_id === payment.plan_id);

  const plan = store.plans.find((p) => p.id === payment.plan_id);
  if (!plan && !planVersion) {
    throw new Error('Associated subscription plan snapshot not found.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const existingSubIdx = store.subscriptions.findIndex((s) => s.business_id === payment.business_id);
  const existingSub = existingSubIdx >= 0 ? store.subscriptions[existingSubIdx] : null;
  const prevSubStatus = existingSub?.status || null;
  const prevPlanCode = existingSub?.plan_code || null;

  // Idempotency guard against duplicate billing period for same payment submission
  const alreadyHasPeriod = store.billing_periods.some(
    (bp) => bp.payment_submission_id === payment.id
  );
  if (alreadyHasPeriod) {
    throw new Error('A billing period record already exists for this payment submission.');
  }

  // Compute authoritative UTC period boundaries
  let periodStart = nowIso;
  if (
    payment.intent === 'renewal' &&
    existingSub &&
    !existingSub.is_trial &&
    existingSub.status === 'ACTIVE' &&
    new Date(existingSub.current_period_end).getTime() > new Date(nowIso).getTime()
  ) {
    periodStart = existingSub.current_period_end;
  }
  const periodEnd = addBillingCycleUtc(periodStart, payment.billing_cycle);

  const snapshotLimits = planVersion ? { ...planVersion.limits } : { ...plan!.limits };
  const snapshotFeatures = planVersion ? { ...planVersion.features } : { ...plan!.features };
  const snapshotGraceDays = planVersion ? planVersion.grace_period_days : plan!.grace_period_days;

  const subscriptionId = existingSub?.id || genBillingId();
  const updatedSub: BusinessSubscription = {
    id: subscriptionId,
    business_id: payment.business_id,
    plan_id: payment.plan_id,
    plan_code: payment.plan_code,
    plan_name: payment.plan_name,
    plan_version: payment.plan_version,
    agreed_price_php: payment.expected_amount_php,
    currency: 'PHP',
    billing_cycle: payment.billing_cycle,
    status: 'ACTIVE',
    is_trial: false,
    trial_started_at: existingSub?.trial_started_at ?? null,
    trial_ends_at: existingSub?.trial_ends_at ?? null,
    trial_extension_count: existingSub?.trial_extension_count ?? 0,
    current_period_start: periodStart,
    current_period_end: periodEnd,
    grace_period_ends_at: null,
    grace_period_days: snapshotGraceDays,
    limits_snapshot: snapshotLimits,
    features_snapshot: snapshotFeatures,
    scheduled_change: null,
    cancelled_at: null,
    suspended_at: null,
    status_reason: `Activated via approved payment ${payment.reference_code}`,
    last_payment_id: payment.id,
    created_at: existingSub?.created_at || nowIso,
    updated_at: nowIso,
  };

  if (existingSubIdx >= 0) {
    store.subscriptions[existingSubIdx] = updatedSub;
  } else {
    store.subscriptions.push(updatedSub);
  }

  // Sync entitlements record
  const entIdx = store.entitlements.findIndex((e) => e.business_id === payment.business_id);
  const ent = syncSubscriptionEntitlementsRecord(updatedSub);
  if (entIdx >= 0) store.entitlements[entIdx] = ent;
  else store.entitlements.push(ent);

  // Mark payment submission approved with idempotency key
  const idempotencyKey = `approved:${payment.id}`;
  const updatedPayment: SubscriptionPaymentSubmission = {
    ...payment,
    subscription_id: subscriptionId,
    status: 'APPROVED',
    reviewed_by: admin.actorId,
    reviewed_by_name: admin.actorName,
    reviewed_at: nowIso,
    review_note: params.reviewNote?.trim() || payment.review_note,
    rejection_reason: null,
    approval_idempotency_key: idempotencyKey,
    updated_at: nowIso,
  };
  store.payment_submissions[pIdx] = updatedPayment;

  // Create immutable billing history period record (NOT an official tax invoice)
  const periodId = genBillingId();
  const billingPeriod: SubscriptionBillingPeriod = {
    id: periodId,
    billing_reference: generateBillingPeriodRef(periodId),
    business_id: payment.business_id,
    business_name_snapshot: payment.business_name_snapshot,
    subscription_id: subscriptionId,
    payment_submission_id: payment.id,
    plan_id: payment.plan_id,
    plan_code: payment.plan_code,
    plan_name: payment.plan_name,
    plan_version: payment.plan_version,
    billing_cycle: payment.billing_cycle,
    intent: payment.intent,
    currency: 'PHP',
    amount_php: payment.expected_amount_php,
    payment_method: payment.payment_method,
    payment_method_label: payment.payment_method_label,
    payment_reference_number: payment.payment_reference_number,
    payment_status: 'APPROVED',
    period_start: periodStart,
    period_end: periodEnd,
    approved_at: nowIso,
    reviewed_by: admin.actorId,
    reviewed_by_name: admin.actorName,
    is_local_data: true,
    document_disclaimer: PAYMENT_CONFIRMATION_DISCLAIMER,
    created_at: nowIso,
  };
  store.billing_periods.unshift(billingPeriod);

  // Immutable audit ledger events
  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: payment.business_id,
    subscriptionId,
    paymentSubmissionId: payment.id,
    eventType: 'PAYMENT_APPROVED',
    previousState: payment.status,
    newState: 'APPROVED',
    reason: params.reviewNote?.trim() || `Approved payment ${payment.reference_code}`,
    metadata: {
      billing_reference: billingPeriod.billing_reference,
      amount_php: payment.expected_amount_php,
      payment_reference_number: payment.payment_reference_number,
      intent: payment.intent,
    },
    createdAt: nowIso,
  });

  const lifecycleEvent =
    payment.intent === 'renewal'
      ? 'SUBSCRIPTION_RENEWED'
      : payment.intent === 'upgrade' || (prevPlanCode && prevPlanCode !== payment.plan_code)
        ? 'PLAN_CHANGED'
        : 'SUBSCRIPTION_ACTIVATED';

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: payment.business_id,
    subscriptionId,
    paymentSubmissionId: payment.id,
    eventType: lifecycleEvent,
    previousState: prevSubStatus ? `${prevPlanCode || 'NONE'} (${prevSubStatus})` : null,
    newState: `${updatedSub.plan_code} (ACTIVE)`,
    reason: `Period ${periodStart.slice(0, 10)} to ${periodEnd.slice(0, 10)}`,
    metadata: { billing_period_id: billingPeriod.id, agreed_price_php: updatedSub.agreed_price_php },
    createdAt: nowIso,
  });

  // Deduplicated in-app notifications to business owner
  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === payment.business_id);
  if (biz?.owner_id) {
    emitBillingNotification(store, {
      userId: biz.owner_id,
      businessId: payment.business_id,
      eventType: 'payment_approved',
      dedupKey: `payment_approved:${payment.id}`,
      title: 'Payment Approved',
      message: `Your payment ${payment.reference_code} for ${payment.plan_name} has been verified and approved.`,
      createdAt: nowIso,
    });

    const subTrigger =
      payment.intent === 'renewal'
        ? 'renewal_completed'
        : payment.intent === 'upgrade'
          ? 'plan_change_completed'
          : 'subscription_activated';
    emitBillingNotification(store, {
      userId: biz.owner_id,
      businessId: payment.business_id,
      eventType: subTrigger,
      dedupKey: `${subTrigger}:${payment.id}`,
      title:
        subTrigger === 'renewal_completed'
          ? 'Subscription Renewed'
          : subTrigger === 'plan_change_completed'
            ? 'Plan Upgrade Completed'
            : 'Subscription Activated',
      message: `${payment.plan_name} (${payment.billing_cycle}) is now active. Ref: ${billingPeriod.billing_reference}.`,
      createdAt: nowIso,
    });
  }

  writeBillingLocalStore(store);
  return { payment: updatedPayment, subscription: updatedSub, billingPeriod };
}

/**
 * Rejects a manual payment submission with mandatory reason.
 */
export function rejectPaymentSubmission(params: {
  adminId: string;
  submissionId: string;
  reason: string;
}): SubscriptionPaymentSubmission {
  const admin = assertSuperAdminBillingPermission(params.adminId, 'billing.payments.approve');
  const reason = params.reason.trim();
  if (reason.length < 5) {
    throw new Error('A clear rejection reason (at least 5 characters) is required.');
  }

  const store = readBillingLocalStore();
  const pIdx = store.payment_submissions.findIndex((p) => p.id === params.submissionId);
  if (pIdx < 0) throw new Error('Payment submission not found.');

  const payment = store.payment_submissions[pIdx];
  if (!VALID_PAYMENT_TRANSITIONS[payment.status].includes('REJECTED')) {
    throw new Error(`Payment in status ${payment.status} cannot be rejected.`);
  }

  const nowIso = new Date().toISOString();
  const updated: SubscriptionPaymentSubmission = {
    ...payment,
    status: 'REJECTED',
    reviewed_by: admin.actorId,
    reviewed_by_name: admin.actorName,
    reviewed_at: nowIso,
    rejection_reason: reason,
    updated_at: nowIso,
  };
  store.payment_submissions[pIdx] = updated;

  appendBillingAuditEvent(store, {
    actorId: admin.actorId,
    actorName: admin.actorName,
    actorRole: 'super_admin',
    businessId: payment.business_id,
    subscriptionId: payment.subscription_id,
    paymentSubmissionId: payment.id,
    eventType: 'PAYMENT_REJECTED',
    previousState: payment.status,
    newState: 'REJECTED',
    reason,
    createdAt: nowIso,
  });

  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === payment.business_id);
  if (biz?.owner_id) {
    emitBillingNotification(store, {
      userId: biz.owner_id,
      businessId: payment.business_id,
      eventType: 'payment_rejected',
      dedupKey: `payment_rejected:${payment.id}`,
      title: 'Payment Submission Rejected',
      message: `Payment ${payment.reference_code} was rejected. Reason: ${reason}`,
      createdAt: nowIso,
    });
  }

  writeBillingLocalStore(store);
  return updated;
}

export function cancelPendingPayment(params: {
  actorId: string;
  businessId: string;
  submissionId: string;
}): SubscriptionPaymentSubmission {
  const access = assertBusinessBillingAccess(params.actorId, params.businessId, 'billing.manage');
  const store = readBillingLocalStore();
  const idx = store.payment_submissions.findIndex(
    (p) => p.id === params.submissionId && p.business_id === params.businessId
  );
  if (idx < 0) throw new Error('Payment submission not found.');

  const payment = store.payment_submissions[idx];
  if (payment.status !== 'PENDING') {
    throw new Error('Only PENDING submissions can be cancelled by the business owner.');
  }

  const nowIso = new Date().toISOString();
  const updated: SubscriptionPaymentSubmission = {
    ...payment,
    status: 'CANCELLED',
    updated_at: nowIso,
  };
  store.payment_submissions[idx] = updated;

  appendBillingAuditEvent(store, {
    actorId: params.actorId,
    actorName: access.actorName,
    actorRole: access.actorRole,
    businessId: params.businessId,
    subscriptionId: payment.subscription_id,
    paymentSubmissionId: payment.id,
    eventType: 'PAYMENT_CANCELLED',
    previousState: 'PENDING',
    newState: 'CANCELLED',
    reason: 'Cancelled by business owner',
    createdAt: nowIso,
  });

  writeBillingLocalStore(store);
  return updated;
}

export function listBusinessPaymentSubmissions(businessId: string): SubscriptionPaymentSubmission[] {
  const store = readBillingLocalStore();
  return store.payment_submissions
    .filter((p) => p.business_id === businessId)
    .sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime());
}

export function listAllPaymentSubmissions(statusFilter?: string): SubscriptionPaymentSubmission[] {
  const store = readBillingLocalStore();
  return store.payment_submissions
    .filter((p) => (!statusFilter || statusFilter === 'all' ? true : p.status === statusFilter))
    .sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime());
}

export function getPaymentSubmissionById(submissionId: string): SubscriptionPaymentSubmission | null {
  const store = readBillingLocalStore();
  return store.payment_submissions.find((p) => p.id === submissionId) || null;
}

/**
 * Strict private payment proof accessor.
 * Accessible ONLY to the owning business owner or an authorized Super Admin.
 */
export function getPrivatePaymentProof(params: {
  actorId: string;
  submissionId: string;
}): PaymentProofMetadata | null {
  const store = readBillingLocalStore();
  const submission = store.payment_submissions.find((p) => p.id === params.submissionId);
  if (!submission) throw new Error('Payment submission not found.');

  if (isSuperAdminUser(params.actorId)) {
    return submission.proof;
  }

  const db = readLocalDb();
  const biz = db.businesses.find((b) => b.id === submission.business_id);
  if (!biz || biz.owner_id !== params.actorId) {
    throw new Error('Access denied: Payment proof images are private and restricted to the business owner or Super Admin.');
  }
  return submission.proof;
}

export function listBusinessBillingHistory(businessId: string): SubscriptionBillingPeriod[] {
  const store = readBillingLocalStore();
  return store.billing_periods
    .filter((bp) => bp.business_id === businessId)
    .sort((a, b) => new Date(b.approved_at).getTime() - new Date(a.approved_at).getTime());
}

export function listAllBillingPeriods(): SubscriptionBillingPeriod[] {
  const store = readBillingLocalStore();
  return [...store.billing_periods].sort(
    (a, b) => new Date(b.approved_at).getTime() - new Date(a.approved_at).getTime()
  );
}
