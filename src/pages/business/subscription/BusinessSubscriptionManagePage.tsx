import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { BusinessBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { SubscriptionStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  evaluateDowngradeCompatibility,
  formatBillingManilaDate,
  formatBillingPhp,
  getBusinessSubscription,
  listSubscriptionPlans,
  schedulePlanDowngrade,
} from '@/src/services/billing';
import type { BillingCycle } from '@/src/types/billing';

export function BusinessSubscriptionManagePage() {
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  useBillingStore();

  const paidPlans = listSubscriptionPlans({ excludeTrial: true }).filter(
    (p) => !p.is_custom_pricing
  );
  const [targetPlanId, setTargetPlanId] = useState(paidPlans[0]?.id || '');
  const [targetCycle, setTargetCycle] = useState<BillingCycle>('monthly');

  useDocumentMeta({
    title: 'Manage Subscription | SulitNgani Business',
    description: 'Renew, upgrade, or check downgrade compatibility for your SulitNgani subscription.',
    noIndex: true,
  });

  if (!user || !business) return null;

  const sub = getBusinessSubscription(business.id);
  const targetPlan = paidPlans.find((p) => p.id === targetPlanId) || null;
  const compat = targetPlan ? evaluateDowngradeCompatibility(business.id, targetPlan) : null;

  const handleScheduleDowngrade = () => {
    if (!targetPlan) return;
    try {
      schedulePlanDowngrade({
        actorId: user.id,
        businessId: business.id,
        targetPlanId: targetPlan.id,
        billingCycle: targetCycle,
      });
      showToast({
        type: 'success',
        title: 'Downgrade scheduled at renewal',
        description: `No business data will be deleted. Effective ${sub ? formatBillingManilaDate(sub.current_period_end) : 'next renewal'}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not schedule change',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription', to: '/business/subscription' },
        { label: 'Manage' },
      ]}
    >
      <BusinessBillingGuard permission="billing.manage">
        <div className="space-y-6 max-w-4xl">
          <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Manage Subscription
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Renew your membership, review downgrade compatibility, and preserve your business data safely.
            </p>
          </div>

          <BillingModeBanner variant="business" />

          {!sub ? (
            <Card className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold">You do not have an active subscription record yet.</p>
              <Link to="/business/subscription/plans">
                <Button variant="primary" size="sm">Choose a Plan</Button>
              </Link>
            </Card>
          ) : (
            <>
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#64748B]">Active Membership</p>
                    <p className="text-xl font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      {sub.plan_name} ({sub.billing_cycle})
                    </p>
                  </div>
                  <SubscriptionStatusBadge status={sub.status} />
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  Current period ends{' '}
                  <strong className="tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                    {formatBillingManilaDate(sub.current_period_end)}
                  </strong>
                  . Agreed price snapshot:{' '}
                  <strong className="tabular-nums text-[#087F5B] dark:text-[#34D399]">
                    {sub.is_trial ? 'Free Trial' : formatBillingPhp(sub.agreed_price_php)}
                  </strong>
                  .
                </p>
                <div className="flex flex-wrap gap-2">
                  {!sub.is_trial && (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<RefreshCw className="w-4 h-4" />}
                      onClick={() =>
                        navigate(
                          `/business/subscription/checkout?planId=${sub.plan_id}&cycle=${sub.billing_cycle}&intent=renewal`
                        )
                      }
                    >
                      Renew Same Plan
                    </Button>
                  )}
                  <Link to="/business/subscription/plans">
                    <Button variant="outline" size="sm">Upgrade Plan</Button>
                  </Link>
                </div>
              </Card>

              <Card className="p-6 space-y-5">
                <CardHeader className="mb-0">
                  <CardTitle>Downgrade Compatibility Check</CardTitle>
                  <CardDescription>
                    Downgrades take effect at renewal. Existing branches, staff, campaigns, and customer rewards are never deleted.
                  </CardDescription>
                </CardHeader>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Target Plan"
                    value={targetPlanId}
                    onChange={(e) => setTargetPlanId(e.target.value)}
                    options={paidPlans.map((p) => ({
                      value: p.id,
                      label: `${p.name} — ${formatBillingPhp(targetCycle === 'annual' ? p.price_annual_php : p.price_monthly_php)}`,
                    }))}
                  />
                  <Select
                    label="Billing Cycle at Renewal"
                    value={targetCycle}
                    onChange={(e) => setTargetCycle(e.target.value as BillingCycle)}
                    options={[
                      { value: 'monthly', label: 'Monthly' },
                      { value: 'annual', label: 'Annual' },
                    ]}
                  />
                </div>

                {compat && (
                  <div
                    className={`rounded-[12px] border p-4 space-y-3 text-xs ${
                      compat.compatible
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]/60 dark:border-[#1E4D3B] dark:bg-[#0D2118]'
                        : 'border-[#FDE68A] bg-[#FFFBEB] dark:border-[#5C4410] dark:bg-[#231B08]'
                    }`}
                  >
                    <p className="font-bold inline-flex items-center gap-1.5 text-[#14251F] dark:text-[#EDF4F0]">
                      {compat.compatible ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[#087F5B]" />
                          Compatible with your current resource usage
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                          {compat.incompatible_resources.length} resource limit(s) exceeded
                        </>
                      )}
                    </p>

                    {compat.incompatible_resources.length > 0 && (
                      <ul className="space-y-2">
                        {compat.incompatible_resources.map((r) => (
                          <li key={r.key} className="text-[#92400E] dark:text-[#FCD34D]">
                            <strong>
                              {r.label}: {r.current_used} used / {r.target_limit} allowed
                            </strong>{' '}
                            (+{r.excess} over limit) — {r.guidance}
                          </li>
                        ))}
                      </ul>
                    )}

                    {compat.disabled_features.length > 0 && (
                      <p className="text-[#64748B] dark:text-[#94ABA0]">
                        Features disabled on {compat.target_plan_name}:{' '}
                        {compat.disabled_features.map((f) => f.label).join(', ')}.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-[11px] text-[#64748B] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#087F5B]" />
                    Zero data deletion guarantee on expiration or downgrade.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!targetPlan || targetPlan.id === sub.plan_id}
                    onClick={handleScheduleDowngrade}
                  >
                    Schedule Change at Renewal
                  </Button>
                </div>
              </Card>
            </>
          )}
        </div>
      </BusinessBillingGuard>
    </BusinessDashboardLayout>
  );
}
