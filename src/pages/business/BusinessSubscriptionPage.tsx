import { useState } from 'react';
import { Check, Info } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { formatCurrencyPhp } from '@/src/components/admin/AdminBadges';
import {
  formatManilaDate,
  PlanUsageIndicator,
  SubscriptionBadge,
} from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { getActivePlanAndLimits } from '@/src/services/businessStore';

export function BusinessSubscriptionPage() {
  const { business } = useAuth();
  const adminStore = useAdminStore();
  const [inquiryPlan, setInquiryPlan] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Subscription & Limits | SulitNgani Business',
    description: 'View your active plan, resource usage quotas, and available plan tiers.',
    noIndex: true,
  });

  if (!business) return null;

  const info = getActivePlanAndLimits(business.id);
  const availablePlans = adminStore.plans.filter((p) => !p.is_archived);

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Subscription' },
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Subscription &amp; Plan Limits
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Limits are enforced dynamically from the platform database. Automated payment processing is scheduled for Phase 10—plan upgrades are currently managed manually by Super Admin.
          </p>
        </div>

        {/* Active Plan Summary & Live Quotas */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-6 space-y-4">
            <div className="space-y-1">
              <CardDescription>Current Active Plan</CardDescription>
              <p className="text-3xl font-bold text-[#14251F] dark:text-[#EDF4F0]">
                {info.plan.name}
              </p>
              <SubscriptionBadge planName={info.plan.code} status={info.status} />
            </div>
            <dl className="space-y-2 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs">
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Billing Cycle</dt>
                <dd className="font-semibold capitalize">{info.billingCycle}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Start Date</dt>
                <dd className="font-semibold tabular-nums">{formatManilaDate(info.startDate)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">End Date</dt>
                <dd className="font-semibold tabular-nums">{info.endDate ? formatManilaDate(info.endDate) : 'Open-ended'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#64748B]">Payment Status</dt>
                <dd className="font-semibold">
                  {info.paymentVerified ? 'Verified manually' : 'Pending / Unverified'}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="lg:col-span-2 p-6 space-y-5">
            <CardHeader className="mb-0">
              <CardTitle>Resource Usage</CardTitle>
              <CardDescription>Live usage compared against your {info.plan.name} plan allowances</CardDescription>
            </CardHeader>
            <div className="space-y-4">
              <PlanUsageIndicator
                label="Branches"
                used={info.branchesUsed}
                limit={info.plan.max_branches}
              />
              <PlanUsageIndicator
                label="Staff Accounts (includes pending invitations)"
                used={info.staffUsed + info.pendingInvitesCount}
                limit={info.plan.max_staff}
              />
              <PlanUsageIndicator
                label="Loyalty Campaigns (Phase 4)"
                used={info.campaignsUsed}
                limit={info.plan.max_campaigns}
              />
            </div>
          </Card>
        </div>

        {/* Plan Comparison (Dynamic from adminStore) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {availablePlans.map((plan) => {
            const isCurrent = plan.id === info.plan.id;
            return (
              <Card
                key={plan.id}
                className={`p-6 flex flex-col justify-between gap-6 ${
                  isCurrent ? 'border-[#087F5B] dark:border-[#34D399]' : ''
                }`}
              >
                <div className="space-y-4">
                  <CardHeader className="mb-0">
                    <CardTitle>{plan.name}</CardTitle>
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>
                  <div>
                    <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                      {formatCurrencyPhp(plan.price_monthly)}
                      <span className="text-sm font-normal text-[#64748B]"> / month</span>
                    </p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {formatCurrencyPhp(plan.price_annual)} / year
                    </p>
                  </div>
                  <ul className="space-y-2 text-sm text-[#475569] dark:text-[#CBD5E1]">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#087F5B]" />
                      <span>Up to <strong className="tabular-nums">{plan.max_branches}</strong> branch{plan.max_branches === 1 ? '' : 'es'}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#087F5B]" />
                      <span>Up to <strong className="tabular-nums">{plan.max_staff}</strong> staff accounts</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#087F5B]" />
                      <span>Up to <strong className="tabular-nums">{plan.max_campaigns}</strong> loyalty campaigns</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#087F5B]" />
                      <span>{plan.analytics_tier}</span>
                    </li>
                  </ul>
                </div>

                <Button
                  variant={isCurrent ? 'secondary' : 'outline'}
                  disabled={isCurrent}
                  fullWidth
                  onClick={() => setInquiryPlan(plan.name)}
                >
                  {isCurrent ? 'Current Plan' : `Request ${plan.name} Upgrade`}
                </Button>
              </Card>
            );
          })}
        </div>
      </div>

      <Modal
        open={Boolean(inquiryPlan)}
        onClose={() => setInquiryPlan(null)}
        title={`Upgrade Inquiry — ${inquiryPlan}`}
        description="Manual subscription management is active in Phase 3."
        maxWidth="sm"
      >
        <div className="space-y-4 text-sm text-[#475569] dark:text-[#CBD5E1]">
          <div className="flex items-start gap-2.5 p-3 rounded-[10px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830]">
            <Info className="w-4 h-4 text-[#087F5B] shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              No online payment gateway is active yet. To switch <strong>{business.business_name}</strong> to the <strong>{inquiryPlan}</strong> plan, contact your SulitNgani Super Administrator to update your subscription record under <em>/admin/subscriptions</em>.
            </p>
          </div>
          <div className="flex justify-end">
            <Button variant="primary" size="sm" onClick={() => setInquiryPlan(null)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </BusinessDashboardLayout>
  );
}
