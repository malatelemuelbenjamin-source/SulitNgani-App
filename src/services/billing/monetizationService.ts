import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import { fromCentavos, toCentavos } from '@/src/services/analytics/analyticsService';
import { escapeCsvField } from '@/src/services/analytics/exportService';
import type { MonetizationMetrics } from '@/src/types/billing';
import { readBillingLocalStore } from '@/src/services/billing/billingStorage';

/**
 * Computes real platform monetization metrics strictly from actual stored records.
 * - Pending and rejected payments are NEVER counted as collected revenue.
 * - Zero fabricated financial numbers.
 * - Clearly flags local-mode data so it is never represented as real collected money.
 */
export function computeMonetizationMetrics(): MonetizationMetrics {
  const store = readBillingLocalStore();
  const subs = store.subscriptions;
  const payments = store.payment_submissions;
  const periods = store.billing_periods;

  const activeSubs = subs.filter((s) => s.status === 'ACTIVE');
  const trialSubs = subs.filter((s) => s.status === 'TRIAL');
  const graceSubs = subs.filter((s) => s.status === 'GRACE_PERIOD');
  const expiredSubs = subs.filter((s) => s.status === 'EXPIRED');
  const suspendedSubs = subs.filter((s) => s.status === 'SUSPENDED');
  const cancelledSubs = subs.filter((s) => s.status === 'CANCELLED');

  const pendingPayments = payments.filter((p) => p.status === 'PENDING');
  const underReviewPayments = payments.filter((p) => p.status === 'UNDER_REVIEW');
  const approvedPayments = payments.filter((p) => p.status === 'APPROVED');
  const rejectedPayments = payments.filter((p) => p.status === 'REJECTED');

  // Recorded collections = sum of APPROVED billing period records only (centavo-exact)
  const recordedCollectionsCentavos = periods.reduce(
    (sum, bp) => sum + (bp.payment_status === 'APPROVED' ? toCentavos(bp.amount_php) : 0),
    0
  );

  // Pending amounts = PENDING + UNDER_REVIEW only (never counted as revenue)
  const pendingAmountCentavos = [...pendingPayments, ...underReviewPayments].reduce(
    (sum, p) => sum + toCentavos(p.submitted_amount_php),
    0
  );

  // Monthly recurring subscription value from ACTIVE paid subscriptions only
  const mrrCentavos = activeSubs.reduce((sum, s) => {
    if (s.is_trial || s.agreed_price_php <= 0) return sum;
    const priceCentavos = toCentavos(s.agreed_price_php);
    const monthlyEquivalent = s.billing_cycle === 'annual' ? Math.round(priceCentavos / 12) : priceCentavos;
    return sum + monthlyEquivalent;
  }, 0);

  // Trial conversion rate: trial-claimed businesses that later achieved an approved paid billing period
  const trialBizIds = new Set(store.trial_claims.map((c) => c.business_id));
  const convertedCount = Array.from(trialBizIds).filter((bizId) =>
    periods.some((bp) => bp.business_id === bizId && bp.payment_status === 'APPROVED')
  ).length;
  const trialConversionPct =
    trialBizIds.size > 0 ? Math.round((convertedCount / trialBizIds.size) * 1000) / 10 : null;

  // Renewal rate: renewal billing periods / businesses with >= 1 approved period
  const businessesWithPaid = new Set(periods.map((bp) => bp.business_id));
  const businessesRenewed = new Set(
    periods.filter((bp) => bp.intent === 'renewal').map((bp) => bp.business_id)
  );
  const renewalRatePct =
    businessesWithPaid.size > 0
      ? Math.round((businessesRenewed.size / businessesWithPaid.size) * 1000) / 10
      : null;

  // Plan distribution
  const planMap = new Map<
    string,
    {
      plan_id: string;
      plan_code: string;
      plan_name: string;
      count: number;
      active_count: number;
      trial_count: number;
      mrrCentavos: number;
    }
  >();

  for (const s of subs) {
    const existing = planMap.get(s.plan_id) || {
      plan_id: s.plan_id,
      plan_code: s.plan_code,
      plan_name: s.plan_name,
      count: 0,
      active_count: 0,
      trial_count: 0,
      mrrCentavos: 0,
    };
    existing.count += 1;
    if (s.status === 'ACTIVE') {
      existing.active_count += 1;
      if (!s.is_trial && s.agreed_price_php > 0) {
        const c = toCentavos(s.agreed_price_php);
        existing.mrrCentavos += s.billing_cycle === 'annual' ? Math.round(c / 12) : c;
      }
    }
    if (s.status === 'TRIAL') existing.trial_count += 1;
    planMap.set(s.plan_id, existing);
  }

  return {
    total_subscriptions: subs.length,
    active_subscriptions: activeSubs.length,
    trial_businesses: trialSubs.length,
    grace_period_subscriptions: graceSubs.length,
    expired_subscriptions: expiredSubs.length,
    suspended_subscriptions: suspendedSubs.length,
    cancelled_subscriptions: cancelledSubs.length,
    pending_payments_count: pendingPayments.length,
    under_review_payments_count: underReviewPayments.length,
    approved_payments_count: approvedPayments.length,
    rejected_payments_count: rejectedPayments.length,
    recorded_collections_php: fromCentavos(recordedCollectionsCentavos),
    monthly_recurring_value_php: fromCentavos(mrrCentavos),
    pending_payment_amount_php: fromCentavos(pendingAmountCentavos),
    trial_conversion_rate_pct: trialConversionPct,
    renewal_rate_pct: renewalRatePct,
    plan_distribution: Array.from(planMap.values())
      .map((entry) => ({
        plan_id: entry.plan_id,
        plan_code: entry.plan_code,
        plan_name: entry.plan_name,
        count: entry.count,
        active_count: entry.active_count,
        trial_count: entry.trial_count,
        mrr_php: fromCentavos(entry.mrrCentavos),
      }))
      .sort((a, b) => b.count - a.count),
    is_local_data: !isSupabaseConfigured,
    calculated_at: new Date().toISOString(),
  };
}

/**
 * Generates a formula-safe UTF-8 BOM CSV export of approved billing period records.
 */
export function buildBillingLedgerCsv(): string {
  const store = readBillingLocalStore();
  const lines: string[] = [];
  lines.push(
    ['Document Notice', 'Payment Confirmation Records only — NOT official BIR tax invoices.']
      .map(escapeCsvField)
      .join(',')
  );
  lines.push(
    [
      'Data Source',
      isSupabaseConfigured ? 'Supabase PostgreSQL' : 'Development Mode — Local Data (Not Real Money)',
    ]
      .map(escapeCsvField)
      .join(',')
  );
  lines.push('');
  lines.push(
    [
      'Billing Ref',
      'Business',
      'Plan',
      'Version',
      'Cycle',
      'Intent',
      'Amount (PHP)',
      'Method',
      'Payment Ref #',
      'Status',
      'Period Start (UTC)',
      'Period End (UTC)',
      'Approved At (UTC)',
      'Reviewed By',
    ]
      .map(escapeCsvField)
      .join(',')
  );

  for (const bp of store.billing_periods) {
    lines.push(
      [
        bp.billing_reference,
        bp.business_name_snapshot,
        bp.plan_name,
        `v${bp.plan_version}`,
        bp.billing_cycle,
        bp.intent,
        bp.amount_php.toFixed(2),
        bp.payment_method_label,
        bp.payment_reference_number,
        bp.payment_status,
        bp.period_start,
        bp.period_end,
        bp.approved_at,
        bp.reviewed_by_name,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
