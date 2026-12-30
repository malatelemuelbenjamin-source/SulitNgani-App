import { Link, useParams } from 'react-router-dom';
import { Archive, Check, PencilLine, Upload, X } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PlanStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  FEATURE_LABELS,
  archivePlan,
  formatBillingManilaDateTime,
  formatBillingPhp,
  getPlanVersions,
  getSubscriptionPlanById,
  publishPlan,
} from '@/src/services/billing';
import type { EntitlementFeatureKey } from '@/src/types/billing';

export function AdminBillingPlanDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const store = useBillingStore();

  useDocumentMeta({
    title: 'Plan Detail | SulitNgani Super Admin',
    description: 'Inspect immutable subscription plan versions and active subscribers.',
    noIndex: true,
  });

  if (!id || !user) return null;
  const plan = getSubscriptionPlanById(id);

  if (!plan) {
    return (
      <AdminShell
        breadcrumbs={[
          { label: 'Super Admin', to: '/admin/dashboard' },
          { label: 'Plans', to: '/admin/billing/plans' },
          { label: 'Not Found' },
        ]}
      >
        <Card className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold">Subscription plan not found.</p>
          <Link to="/admin/billing/plans">
            <Button variant="outline" size="sm">Back to Plans</Button>
          </Link>
        </Card>
      </AdminShell>
    );
  }

  const versions = getPlanVersions(plan.id);
  const subscribers = store.subscriptions.filter((s) => s.plan_id === plan.id);

  const handlePublish = () => {
    try {
      const res = publishPlan(user.id, plan.id);
      showToast({
        type: 'success',
        title: `Published v${res.version.version_number}`,
        description: 'Immutable snapshot recorded for future subscriptions.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Publish failed',
        description: err instanceof Error ? err.message : 'Unable to publish.',
      });
    }
  };

  const handleArchive = () => {
    try {
      archivePlan(user.id, plan.id);
      showToast({
        type: 'info',
        title: 'Plan archived',
        description: 'Existing subscribers retain their agreed snapshots.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Archive failed',
        description: err instanceof Error ? err.message : 'Unable to archive.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Plans', to: '/admin/billing/plans' },
        { label: plan.name },
      ]}
    >
      <AdminBillingGuard permission="billing.plans.manage">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  {plan.name}
                </h1>
                <PlanStatusBadge status={plan.status} />
              </div>
              <p className="text-xs font-mono text-[#64748B]">
                {plan.code} · Current version v{plan.current_version} · {subscribers.length} subscriber(s)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/admin/billing/plans/${plan.id}/edit`}>
                <Button variant="outline" size="sm" leftIcon={<PencilLine className="w-4 h-4" />}>
                  Edit Plan
                </Button>
              </Link>
              <Button variant="primary" size="sm" leftIcon={<Upload className="w-4 h-4" />} onClick={handlePublish}>
                Publish New Version
              </Button>
              {plan.status !== 'ARCHIVED' && (
                <Button variant="outline" size="sm" leftIcon={<Archive className="w-4 h-4" />} onClick={handleArchive}>
                  Archive
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-6 space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>Current Configuration</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-[#64748B]">Monthly Price</dt>
                  <dd className="font-bold tabular-nums">
                    {plan.is_custom_pricing ? 'Custom' : formatBillingPhp(plan.price_monthly_php)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Annual Price</dt>
                  <dd className="font-bold tabular-nums">
                    {plan.is_custom_pricing ? 'Custom' : formatBillingPhp(plan.price_annual_php)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Trial Duration</dt>
                  <dd className="font-bold tabular-nums">{plan.trial_duration_days} days</dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Grace Period</dt>
                  <dd className="font-bold tabular-nums">{plan.grace_period_days} days</dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Branches / Staff</dt>
                  <dd className="font-bold tabular-nums">
                    {plan.limits.max_branches} / {plan.limits.max_staff}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#64748B]">Cards / Promos / Referrals</dt>
                  <dd className="font-bold tabular-nums">
                    {plan.limits.max_loyalty_campaigns} / {plan.limits.max_promotions} / {plan.limits.max_referral_campaigns}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs">
                {(Object.keys(FEATURE_LABELS) as EntitlementFeatureKey[]).map((key) => (
                  <div key={key} className="flex items-center gap-1.5">
                    {plan.features[key] ? (
                      <Check className="w-3.5 h-3.5 text-[#087F5B]" />
                    ) : (
                      <X className="w-3.5 h-3.5 text-[#94A3B8]" />
                    )}
                    <span className={plan.features[key] ? '' : 'text-[#94A3B8]'}>
                      {FEATURE_LABELS[key]}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>Immutable Version History</CardTitle>
                <CardDescription>Preserves exact pricing and limit snapshots</CardDescription>
              </CardHeader>
              {versions.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4 text-center">
                  No published versions yet (Draft only).
                </p>
              ) : (
                <div className="space-y-2.5">
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] p-3 text-xs flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                          v{v.version_number} — {v.is_custom_pricing ? 'Custom' : `${formatBillingPhp(v.price_monthly_php)}/mo`}
                        </p>
                        <p className="text-[#64748B]">
                          Branches {v.limits.max_branches} · Staff {v.limits.max_staff} · Cards {v.limits.max_loyalty_campaigns}
                        </p>
                      </div>
                      <span className="text-[11px] tabular-nums text-[#64748B] whitespace-nowrap">
                        {formatBillingManilaDateTime(v.published_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </AdminBillingGuard>
    </AdminShell>
  );
}
