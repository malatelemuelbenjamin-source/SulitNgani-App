import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, Mail } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { BusinessBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PlanCard } from '@/src/components/billing/PlanCard';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  activateFreeTrial,
  formatBillingManilaDate,
  getBusinessSubscription,
  hasClaimedFreeTrial,
  listSubscriptionPlans,
} from '@/src/services/billing';
import type { BillingCycle, SubscriptionPlan } from '@/src/types/billing';

export function BusinessSubscriptionPlansPage() {
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  useBillingStore();

  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [enterprisePlan, setEnterprisePlan] = useState<SubscriptionPlan | null>(null);

  useDocumentMeta({
    title: 'Subscription Plans | SulitNgani Business',
    description: 'Compare configurable SulitNgani plans and choose monthly or annual billing.',
    noIndex: true,
  });

  if (!user || !business) return null;

  const plans = listSubscriptionPlans();
  const currentSub = getBusinessSubscription(business.id);
  const trialClaimed = hasClaimedFreeTrial(business.id);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.is_trial_plan) {
      try {
        const sub = activateFreeTrial({
          actorId: user.id,
          businessId: business.id,
          planId: plan.id,
        });
        showToast({
          type: 'success',
          title: 'Free Trial Activated',
          description: `Active until ${formatBillingManilaDate(sub.trial_ends_at)}.`,
        });
        navigate('/business/subscription');
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Trial unavailable',
          description: err instanceof Error ? err.message : 'Unable to start trial.',
        });
      }
      return;
    }

    if (plan.is_custom_pricing) {
      setEnterprisePlan(plan);
      return;
    }

    const intent =
      currentSub && !currentSub.is_trial && currentSub.plan_id === plan.id
        ? 'renewal'
        : currentSub && !currentSub.is_trial
          ? 'upgrade'
          : 'activation';

    navigate(
      `/business/subscription/checkout?planId=${encodeURIComponent(plan.id)}&cycle=${cycle}&intent=${intent}`
    );
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription', to: '/business/subscription' },
        { label: 'Plans' },
      ]}
    >
      <BusinessBillingGuard permission="billing.view">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Choose Your Plan
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                Configurable membership plans for local businesses. Paid plans activate after manual payment verification.
              </p>
            </div>
            <div
              role="group"
              aria-label="Billing cycle toggle"
              className="inline-flex p-1 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] shrink-0"
            >
              {(['monthly', 'annual'] as BillingCycle[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setCycle(option)}
                  className={`px-4 py-1.5 rounded-[8px] text-xs font-bold capitalize transition-colors cursor-pointer ${
                    cycle === option
                      ? 'bg-[#087F5B] text-white'
                      : 'text-[#475569] dark:text-[#A9BCB3] hover:text-[#14251F]'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <BillingModeBanner variant="business" />

          {plans.length === 0 ? (
            <Card className="p-10 text-center space-y-2">
              <Layers className="w-8 h-8 text-[#64748B] mx-auto" />
              <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                No published subscription plans yet
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                Ask a Super Admin to publish or seed the configurable plan templates in <code>/admin/billing/plans</code>.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {plans.map((plan) => {
                const isCurrent = Boolean(
                  currentSub && currentSub.plan_id === plan.id && currentSub.status === 'ACTIVE'
                );
                const trialUnavailable = plan.is_trial_plan && trialClaimed;
                const ctaLabel = plan.is_trial_plan
                  ? trialClaimed
                    ? 'Trial Already Used'
                    : `Start ${plan.trial_duration_days}-Day Free Trial`
                  : plan.is_custom_pricing
                    ? 'Contact Admin'
                    : isCurrent
                      ? `Renew ${plan.name}`
                      : `Select ${plan.name}`;

                return (
                  <PlanCard
                    key={plan.id}
                    plan={plan}
                    billingCycle={cycle}
                    isCurrent={isCurrent}
                    ctaLabel={ctaLabel}
                    ctaDisabled={trialUnavailable}
                    onSelect={handleSelectPlan}
                    footerNote={
                      !plan.is_trial_plan && !plan.is_custom_pricing
                        ? 'No auto-charge — manual payment review required'
                        : undefined
                    }
                  />
                );
              })}
            </div>
          )}
        </div>

        <Modal
          open={Boolean(enterprisePlan)}
          onClose={() => setEnterprisePlan(null)}
          title={`${enterprisePlan?.name || 'Enterprise'} — Custom Terms`}
          description="Enterprise memberships are configured manually by a SulitNgani Super Admin."
          maxWidth="sm"
        >
          <div className="space-y-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
            <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830]">
              <Mail className="w-4 h-4 text-[#087F5B] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                For custom pricing, higher branch quotas, and multi-municipality setups for{' '}
                <strong>{business.business_name}</strong>, please contact your SulitNgani Super Administrator.
              </p>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setEnterprisePlan(null)}>
                Got it
              </Button>
            </div>
          </div>
        </Modal>
      </BusinessBillingGuard>
    </BusinessDashboardLayout>
  );
}
