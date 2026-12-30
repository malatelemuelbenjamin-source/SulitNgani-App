import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CreditCard,
  History,
  Layers,
  RefreshCw,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { BusinessBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import {
  PaymentStatusBadge,
  SubscriptionStatusBadge,
} from '@/src/components/billing/BillingStatusBadges';
import { ResourceUsageBar } from '@/src/components/billing/ResourceUsageBar';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  FEATURE_LABELS,
  activateFreeTrial,
  daysRemainingUtc,
  evaluateSubscriptionLifecycles,
  formatBillingManilaDate,
  formatBillingPhp,
  getBusinessResourceUsageSnapshot,
  getBusinessSubscription,
  hasClaimedFreeTrial,
  listBusinessPaymentSubmissions,
  listSubscriptionPlans,
} from '@/src/services/billing';
import type { EntitlementFeatureKey } from '@/src/types/billing';

export function BusinessSubscriptionOverviewPage() {
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  useBillingStore();

  useDocumentMeta({
    title: 'Subscription & Billing | SulitNgani Business',
    description: 'Manage your SulitNgani subscription plan, usage limits, renewals, and billing history.',
    noIndex: true,
  });

  useEffect(() => {
    try {
      evaluateSubscriptionLifecycles();
    } catch {
      // non-fatal lifecycle check
    }
  }, []);

  if (!business || !user) return null;

  const subscription = getBusinessSubscription(business.id);
  const usage = getBusinessResourceUsageSnapshot(business.id);
  const trialUsed = hasClaimedFreeTrial(business.id);
  const publishedPlans = listSubscriptionPlans();
  const hasTrialPlan = publishedPlans.some((p) => p.is_trial_plan);
  const pendingPayments = listBusinessPaymentSubmissions(business.id).filter(
    (p) => p.status === 'PENDING' || p.status === 'UNDER_REVIEW'
  );
  const remainingDays = subscription
    ? daysRemainingUtc(
        subscription.status === 'GRACE_PERIOD'
          ? subscription.grace_period_ends_at
          : subscription.current_period_end
      )
    : 0;

  const handleStartTrial = () => {
    try {
      const sub = activateFreeTrial({ actorId: user.id, businessId: business.id });
      showToast({
        type: 'success',
        title: 'Free Trial Activated',
        description: `${sub.plan_name} is active until ${formatBillingManilaDate(sub.trial_ends_at)}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not activate trial',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription' },
      ]}
    >
      <BusinessBillingGuard permission="billing.view">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Subscription &amp; Membership
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                Track your active plan, feature entitlements, resource usage, and manual billing records.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/business/subscription/plans">
                <Button variant="primary" size="sm" leftIcon={<Layers className="w-4 h-4" />}>
                  View Plans
                </Button>
              </Link>
              <Link to="/business/subscription/payment">
                <Button variant="outline" size="sm" leftIcon={<CreditCard className="w-4 h-4" />}>
                  Submit Payment
                </Button>
              </Link>
              <Link to="/business/subscription/history">
                <Button variant="outline" size="sm" leftIcon={<History className="w-4 h-4" />}>
                  Billing History
                </Button>
              </Link>
              <Link to="/business/subscription/manage">
                <Button variant="outline" size="sm" leftIcon={<Settings2 className="w-4 h-4" />}>
                  Manage Plan
                </Button>
              </Link>
            </div>
          </div>

          <BillingModeBanner variant="business" />

          {/* Trial Callout when no subscription exists */}
          {!subscription && (
            <Card className="p-6 border-[#087F5B]/40 bg-[#F0FDF4]/70 dark:bg-[#0F241B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#064E3B] dark:text-[#6EE7B7]">
                  <Sparkles className="w-4 h-4" />
                  No active subscription yet
                </p>
                <p className="text-sm text-[#14251F] dark:text-[#EDF4F0] font-semibold">
                  {usage.rollout_mode === 'grandfathered_advisory'
                    ? 'Your existing workspace remains accessible during advisory rollout.'
                    : 'Choose a plan or activate your eligible free trial to unlock full access.'}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  {hasTrialPlan && !trialUsed
                    ? 'You can start a one-time free trial now without submitting payment.'
                    : 'Browse published subscription plans to submit a manual payment request.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {hasTrialPlan && !trialUsed && (
                  <Button variant="primary" size="sm" onClick={handleStartTrial}>
                    Activate Free Trial
                  </Button>
                )}
                <Link to="/business/subscription/plans">
                  <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Browse Plans
                  </Button>
                </Link>
              </div>
            </Card>
          )}

          {/* Current Subscription + Live Resource Usage */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="p-6 space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94ABA0]">
                  Current Plan
                </p>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-2xl font-extrabold text-[#14251F] dark:text-[#EDF4F0]">
                    {subscription ? subscription.plan_name : 'Unassigned'}
                  </p>
                  <SubscriptionStatusBadge status={subscription?.status || 'NONE'} />
                </div>
                {subscription && (
                  <p className="text-lg font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                    {subscription.is_trial
                      ? 'Free Trial'
                      : `${formatBillingPhp(subscription.agreed_price_php)} / ${subscription.billing_cycle === 'annual' ? 'year' : 'month'}`}
                  </p>
                )}
              </div>

              {subscription && (
                <dl className="space-y-2.5 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B]">Billing Cycle</dt>
                    <dd className="font-semibold capitalize">{subscription.billing_cycle}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B]">Plan Snapshot</dt>
                    <dd className="font-mono font-semibold">
                      {subscription.plan_code} v{subscription.plan_version}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B]">Start Date (Manila)</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatBillingManilaDate(subscription.current_period_start)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B]">
                      {subscription.status === 'GRACE_PERIOD' ? 'Grace Ends' : 'Expiration Date'}
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      {formatBillingManilaDate(
                        subscription.status === 'GRACE_PERIOD'
                          ? subscription.grace_period_ends_at
                          : subscription.current_period_end
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#64748B] inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5" /> Remaining Days
                    </dt>
                    <dd className="font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                      {remainingDays} day{remainingDays === 1 ? '' : 's'}
                    </dd>
                  </div>
                </dl>
              )}

              {subscription && (
                <div className="flex flex-col gap-2 pt-2">
                  {!subscription.is_trial && (
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      leftIcon={<RefreshCw className="w-4 h-4" />}
                      onClick={() =>
                        navigate(
                          `/business/subscription/checkout?planId=${subscription.plan_id}&cycle=${subscription.billing_cycle}&intent=renewal`
                        )
                      }
                    >
                      Renew Subscription
                    </Button>
                  )}
                  <Link to="/business/subscription/plans">
                    <Button variant="outline" size="sm" fullWidth>
                      {subscription.is_trial ? 'Upgrade to Paid Plan' : 'Change / Upgrade Plan'}
                    </Button>
                  </Link>
                </div>
              )}

              {subscription?.scheduled_change && (
                <div className="rounded-[10px] border border-[#BFDBFE] dark:border-[#1E3A8A] bg-[#EFF6FF] dark:bg-[#172554]/50 p-3 text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                  <p className="font-bold">Scheduled Downgrade</p>
                  <p>
                    Switching to <strong>{subscription.scheduled_change.target_plan_name}</strong> ({subscription.scheduled_change.target_billing_cycle}) on{' '}
                    {formatBillingManilaDate(subscription.scheduled_change.effective_at)}.
                  </p>
                </div>
              )}
            </Card>

            <Card className="lg:col-span-2 p-6 space-y-5">
              <CardHeader className="mb-0">
                <CardTitle>Live Resource Usage</CardTitle>
                <CardDescription>
                  Actual usage counted from your business records compared against {usage.plan_name} allowances.
                  {usage.rollout_mode === 'grandfathered_advisory' &&
                    ' (Advisory rollout mode active)'}
                </CardDescription>
              </CardHeader>
              <div className="space-y-4">
                {usage.ordered.map((item) => (
                  <ResourceUsageBar key={item.key} item={item} />
                ))}
              </div>
            </Card>
          </div>

          {/* Pending Payment Alert */}
          {pendingPayments.length > 0 && (
            <Card className="p-5 space-y-3 border-[#FDE68A] dark:border-[#5C4410]">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Pending Manual Payment Verification</CardTitle>
                <Link
                  to="/business/subscription/payment"
                  className="text-xs font-bold text-[#087F5B] dark:text-[#34D399] hover:underline"
                >
                  Track Submissions
                </Link>
              </div>
              <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                {pendingPayments.map((p) => (
                  <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        {p.plan_name} ({p.billing_cycle}) — <span className="font-mono">{p.reference_code}</span>
                      </p>
                      <p className="text-[#64748B] dark:text-[#94ABA0]">
                        {p.payment_method_label} · Ref {p.payment_reference_number} · {formatBillingPhp(p.submitted_amount_php)}
                      </p>
                    </div>
                    <PaymentStatusBadge status={p.status} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Feature Entitlements */}
          <Card className="p-6 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Feature Entitlements</CardTitle>
              <CardDescription>
                Features included in your current access snapshot. Expired subscriptions keep historical data readable.
              </CardDescription>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(Object.keys(FEATURE_LABELS) as EntitlementFeatureKey[]).map((key) => {
                const enabled = usage.features[key];
                return (
                  <div
                    key={key}
                    className={`flex items-center gap-2 rounded-[10px] border px-3 py-2 text-xs ${
                      enabled
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]/60 text-[#064E3B] dark:border-[#1E4D3B] dark:bg-[#0D2118] dark:text-[#86EFAC]'
                        : 'border-[#E2E8E4] bg-[#F8FAFC] text-[#94A3B8] dark:border-[#1E312A] dark:bg-[#0D1713] dark:text-[#5B7268]'
                    }`}
                  >
                    {enabled ? (
                      <Check className="w-4 h-4 shrink-0 text-[#087F5B] dark:text-[#34D399]" />
                    ) : (
                      <X className="w-4 h-4 shrink-0" />
                    )}
                    <span className="font-medium">{FEATURE_LABELS[key]}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </BusinessBillingGuard>
    </BusinessDashboardLayout>
  );
}
