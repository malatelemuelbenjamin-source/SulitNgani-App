import { Link } from 'react-router-dom';
import { Archive, Eye, Layers, PencilLine, Plus, Sparkles, Upload } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { PlanStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  archivePlan,
  formatBillingPhp,
  listSubscriptionPlans,
  publishPlan,
  seedDefaultPlanTemplates,
} from '@/src/services/billing';

export function AdminBillingPlansPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const billingStore = useBillingStore();

  useDocumentMeta({
    title: 'Billing Plans | SulitNgani Super Admin',
    description: 'Create, publish, version, and archive configurable subscription plans.',
    noIndex: true,
  });

  if (!user) return null;

  const plans = listSubscriptionPlans({ includeDrafts: true, includeArchived: true });

  const handleSeed = () => {
    try {
      const res = seedDefaultPlanTemplates(user.id);
      showToast({
        type: 'success',
        title: `Seeded ${res.seededCount} plan template(s)`,
        description:
          res.skippedCount > 0
            ? `${res.skippedCount} existing template(s) skipped. No fake subscriptions were created.`
            : 'FREE TRIAL, STARTER, GROWTH, PRO, and ENTERPRISE templates published. No fake subscriptions created.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Seed failed',
        description: err instanceof Error ? err.message : 'Unable to seed templates.',
      });
    }
  };

  const handlePublish = (planId: string, name: string) => {
    try {
      const res = publishPlan(user.id, planId);
      showToast({
        type: 'success',
        title: `${name} published`,
        description: `Version v${res.version.version_number} snapshot saved.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Publish failed',
        description: err instanceof Error ? err.message : 'Check plan configuration.',
      });
    }
  };

  const handleArchive = (planId: string, name: string) => {
    try {
      archivePlan(user.id, planId);
      showToast({
        type: 'info',
        title: `${name} archived`,
        description: 'Existing subscribers keep their agreed snapshot and pricing.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Archive failed',
        description: err instanceof Error ? err.message : 'Unable to archive plan.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Plans' },
      ]}
    >
      <AdminBillingGuard permission="billing.plans.manage">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Subscription Plans &amp; Versioning
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                Publishing creates an immutable price/limit snapshot. Editing a plan never silently changes existing subscribers&apos; agreed price.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Sparkles className="w-4 h-4" />}
                onClick={handleSeed}
              >
                Seed Default Templates
              </Button>
              <Link to="/admin/billing/plans/create">
                <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                  Create Plan
                </Button>
              </Link>
            </div>
          </div>

          <BillingModeBanner variant="admin" />

          {plans.length === 0 ? (
            <Card className="p-10 text-center space-y-4">
              <Layers className="w-8 h-8 text-[#64748B] mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  No Phase 10 plans configured yet
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0] max-w-md mx-auto">
                  Seeding is explicit and optional. Click &ldquo;Seed Default Templates&rdquo; to load FREE TRIAL, STARTER (₱299), GROWTH (₱599), PRO (₱999), and ENTERPRISE — zero fake subscriptions are inserted.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button variant="primary" size="sm" onClick={handleSeed}>
                  Seed Default Templates
                </Button>
                <Link to="/admin/billing/plans/create">
                  <Button variant="outline" size="sm">Create Custom Plan</Button>
                </Link>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {plans.map((plan) => {
                const subCount = billingStore.subscriptions.filter((s) => s.plan_id === plan.id).length;
                return (
                  <Card
                    key={plan.id}
                    className={`p-6 flex flex-col justify-between gap-5 ${
                      plan.status === 'ARCHIVED' ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle>{plan.name}</CardTitle>
                          <p className="font-mono text-[11px] text-[#64748B]">
                            {plan.code} · v{plan.current_version}
                          </p>
                        </div>
                        <PlanStatusBadge status={plan.status} />
                      </div>

                      <div>
                        {plan.is_custom_pricing ? (
                          <p className="text-2xl font-extrabold text-[#14251F] dark:text-[#EDF4F0]">
                            Custom Pricing
                          </p>
                        ) : (
                          <>
                            <p className="text-2xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                              {formatBillingPhp(plan.price_monthly_php)}
                              <span className="text-xs font-normal text-[#64748B]"> / mo</span>
                            </p>
                            <p className="text-xs text-[#64748B] tabular-nums">
                              {formatBillingPhp(plan.price_annual_php)} / year · Trial {plan.trial_duration_days}d · Grace {plan.grace_period_days}d
                            </p>
                          </>
                        )}
                      </div>

                      <CardDescription>{plan.description}</CardDescription>

                      <dl className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                        <div>
                          <dt className="text-[#64748B]">Branches</dt>
                          <dd className="font-bold tabular-nums">{plan.limits.max_branches}</dd>
                        </div>
                        <div>
                          <dt className="text-[#64748B]">Staff</dt>
                          <dd className="font-bold tabular-nums">{plan.limits.max_staff}</dd>
                        </div>
                        <div>
                          <dt className="text-[#64748B]">Loyalty Cards</dt>
                          <dd className="font-bold tabular-nums">{plan.limits.max_loyalty_campaigns}</dd>
                        </div>
                        <div>
                          <dt className="text-[#64748B]">Subscribers</dt>
                          <dd className="font-bold tabular-nums text-[#087F5B]">{subCount}</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                      <Link to={`/admin/billing/plans/${plan.id}`} className="flex-1">
                        <Button variant="outline" size="sm" fullWidth leftIcon={<Eye className="w-3.5 h-3.5" />}>
                          Details
                        </Button>
                      </Link>
                      <Link to={`/admin/billing/plans/${plan.id}/edit`} className="flex-1">
                        <Button variant="outline" size="sm" fullWidth leftIcon={<PencilLine className="w-3.5 h-3.5" />}>
                          Edit
                        </Button>
                      </Link>
                      {plan.status !== 'PUBLISHED' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<Upload className="w-3.5 h-3.5" />}
                          onClick={() => handlePublish(plan.id, plan.name)}
                        >
                          Publish
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Archive className="w-3.5 h-3.5" />}
                          onClick={() => handleArchive(plan.id, plan.name)}
                        >
                          Archive
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </AdminBillingGuard>
    </AdminShell>
  );
}
