import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Calculator, Info } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { BusinessBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  calculatePlanCharge,
  formatBillingManilaDate,
  formatBillingPhp,
  getBillingRolloutSettings,
  listSubscriptionPlans,
} from '@/src/services/billing';
import type { BillingCycle } from '@/src/types/billing';

export function BusinessSubscriptionCheckoutPage() {
  const { business } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  useBillingStore();

  const paidPlans = listSubscriptionPlans({ excludeTrial: true }).filter(
    (p) => !p.is_custom_pricing
  );
  const initialPlanId = params.get('planId') || paidPlans[0]?.id || '';
  const initialCycle: BillingCycle = params.get('cycle') === 'annual' ? 'annual' : 'monthly';
  const rawIntent = params.get('intent');
  const intent: 'activation' | 'renewal' | 'upgrade' =
    rawIntent === 'renewal' ? 'renewal' : rawIntent === 'upgrade' ? 'upgrade' : 'activation';

  const [selectedPlanId, setSelectedPlanId] = useState(initialPlanId);
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);

  useDocumentMeta({
    title: 'Subscription Checkout | SulitNgani Business',
    description: 'Review plan charge calculation before submitting manual payment.',
    noIndex: true,
  });

  if (!business) return null;

  const settings = getBillingRolloutSettings();
  const enabledMethods = settings.payment_methods.filter((m) => m.enabled);

  let chargeError: string | null = null;
  let charge: ReturnType<typeof calculatePlanCharge> | null = null;
  if (selectedPlanId) {
    try {
      charge = calculatePlanCharge({
        businessId: business.id,
        planId: selectedPlanId,
        billingCycle: cycle,
        intent,
      });
    } catch (err) {
      chargeError = err instanceof Error ? err.message : 'Unable to compute charge.';
    }
  }

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription', to: '/business/subscription' },
        { label: 'Checkout' },
      ]}
    >
      <BusinessBillingGuard permission="billing.manage">
        <div className="space-y-6 max-w-4xl">
          <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Subscription Checkout Summary
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Manual payment policy — review your exact expected charge before sending payment.
            </p>
          </div>

          <BillingModeBanner variant="business" />

          {paidPlans.length === 0 ? (
            <Card className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold">No paid plans are currently published.</p>
              <Link to="/business/subscription/plans">
                <Button variant="outline" size="sm">Back to Plans</Button>
              </Link>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <Card className="lg:col-span-3 p-6 space-y-5">
                <CardHeader className="mb-0">
                  <CardTitle className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#087F5B]" />
                    Plan Selection &amp; Billing Cycle
                  </CardTitle>
                  <CardDescription>Intent: <strong className="capitalize">{intent}</strong></CardDescription>
                </CardHeader>

                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                    Select Plan
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="mt-1.5 w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] text-sm font-medium"
                    >
                      {paidPlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatBillingPhp(cycle === 'annual' ? p.price_annual_php : p.price_monthly_php)} / {cycle === 'annual' ? 'year' : 'month'}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    {(['monthly', 'annual'] as BillingCycle[]).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCycle(opt)}
                        className={`p-3 rounded-[10px] border text-left transition-colors cursor-pointer ${
                          cycle === opt
                            ? 'border-[#087F5B] bg-[#F0FDF4] dark:bg-[#133326]'
                            : 'border-[#E2E8E4] dark:border-[#233830]'
                        }`}
                      >
                        <p className="text-xs font-bold capitalize text-[#14251F] dark:text-[#EDF4F0]">
                          {opt}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                          {opt === 'annual' ? '365-day period' : '30-day period'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {enabledMethods.length > 0 && (
                  <div className="pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A] space-y-2.5">
                    <p className="text-xs font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Configured Manual Payment Channels
                    </p>
                    <div className="space-y-2">
                      {enabledMethods.map((m) => (
                        <div
                          key={m.id}
                          className="p-3 rounded-[10px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830] text-xs"
                        >
                          <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">{m.label}</p>
                          <p className="text-[#64748B] dark:text-[#94ABA0]">
                            Account: {m.account_name} · <span className="font-mono">{m.account_number}</span>
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              <Card className="lg:col-span-2 p-6 space-y-5 h-fit">
                <CardHeader className="mb-0">
                  <CardTitle>Charge Calculation</CardTitle>
                </CardHeader>

                {chargeError ? (
                  <p className="text-xs text-[#DC2626]">{chargeError}</p>
                ) : charge ? (
                  <>
                    <dl className="space-y-2.5 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-[#64748B]">Business</dt>
                        <dd className="font-semibold text-right">{business.business_name}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#64748B]">Plan Snapshot</dt>
                        <dd className="font-semibold">
                          {charge.plan_name} (v{charge.plan_version})
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#64748B]">Billing Cycle</dt>
                        <dd className="font-semibold capitalize">{charge.billing_cycle}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#64748B]">Estimated Period</dt>
                        <dd className="font-semibold tabular-nums text-right">
                          {formatBillingManilaDate(charge.period_start)} → {formatBillingManilaDate(charge.period_end)}
                        </dd>
                      </div>
                      <div className="flex justify-between pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-sm">
                        <dt className="font-bold">Amount Due</dt>
                        <dd className="font-extrabold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                          {formatBillingPhp(charge.charge_amount_php)}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex items-start gap-2 rounded-[10px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830] p-3 text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                      <Info className="w-4 h-4 shrink-0 text-[#087F5B] mt-0.5" />
                      <p>{charge.policy_note}</p>
                    </div>

                    <Button
                      variant="primary"
                      fullWidth
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                      onClick={() =>
                        navigate(
                          `/business/subscription/payment?planId=${encodeURIComponent(charge.plan_id)}&cycle=${charge.billing_cycle}&intent=${charge.intent}`
                        )
                      }
                    >
                      Proceed to Payment Form
                    </Button>
                  </>
                ) : null}
              </Card>
            </div>
          )}
        </div>
      </BusinessBillingGuard>
    </BusinessDashboardLayout>
  );
}
