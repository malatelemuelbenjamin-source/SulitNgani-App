import { useState } from 'react';
import { Archive, Layers, PencilLine, Plus, RotateCcw } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input, Textarea } from '@/src/components/ui/FormControls';
import { formatCurrencyPhp } from '@/src/components/admin/AdminBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { adminSavePlan } from '@/src/services/adminStore';
import type { ConfigurablePlan } from '@/src/types/database';

interface PlanDraft {
  id?: string;
  code: string;
  name: string;
  description: string;
  price_monthly: number;
  price_annual: number;
  max_branches: number;
  max_campaigns: number;
  max_staff: number;
  analytics_tier: string;
  is_active: boolean;
  is_archived: boolean;
}

const emptyDraft: PlanDraft = {
  code: '',
  name: '',
  description: '',
  price_monthly: 299,
  price_annual: 2990,
  max_branches: 1,
  max_campaigns: 2,
  max_staff: 2,
  analytics_tier: 'Basic analytics',
  is_active: true,
  is_archived: false,
};

export function AdminPlansPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adminStore = useAdminStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<PlanDraft>(emptyDraft);

  useDocumentMeta({
    title: 'Subscription Plans | SulitNgani Super Admin',
    description: 'Configure SulitNgani subscription plan tiers and feature limits.',
    noIndex: true,
  });

  const openCreate = () => {
    setDraft(emptyDraft);
    setModalOpen(true);
  };

  const openEdit = (plan: ConfigurablePlan) => {
    setDraft({
      id: plan.id,
      code: plan.code,
      name: plan.name,
      description: plan.description,
      price_monthly: plan.price_monthly,
      price_annual: plan.price_annual,
      max_branches: plan.max_branches,
      max_campaigns: plan.max_campaigns,
      max_staff: plan.max_staff,
      analytics_tier: plan.analytics_tier,
      is_active: plan.is_active,
      is_archived: plan.is_archived,
    });
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!user) return;
    try {
      adminSavePlan(user.id, {
        ...draft,
        price_monthly: Math.max(0, Number(draft.price_monthly) || 0),
        price_annual: Math.max(0, Number(draft.price_annual) || 0),
        max_branches: Math.max(1, Number(draft.max_branches) || 1),
        max_campaigns: Math.max(1, Number(draft.max_campaigns) || 1),
        max_staff: Math.max(1, Number(draft.max_staff) || 1),
      });
      showToast({
        type: 'success',
        title: draft.id ? 'Plan updated' : 'Plan created',
        description: `${draft.name} configuration has been saved.`,
      });
      setModalOpen(false);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Check plan details.',
      });
    }
  };

  const handleArchiveToggle = (plan: ConfigurablePlan) => {
    if (!user) return;
    const assignedCount = adminStore.subscriptions.filter((s) => s.plan_id === plan.id).length;
    if (!plan.is_archived && assignedCount > 0) {
      showToast({
        type: 'info',
        title: 'Plan archived for new assignments',
        description: `${assignedCount} existing business(es) remain linked to this plan.`,
      });
    }
    try {
      adminSavePlan(user.id, {
        ...plan,
        is_archived: !plan.is_archived,
        is_active: plan.is_archived ? true : false,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update plan.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Subscription Plans' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Subscription Plans
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Configure pricing tiers and limits. Online payment processing is not connected; plans are assigned manually from Subscriptions.
            </p>
          </div>
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={openCreate}>
            Create Plan
          </Button>
        </div>

        <div className="p-4 rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#101D18] text-xs text-[#64748B] dark:text-[#94ABA0]">
          <strong className="text-[#14251F] dark:text-[#EDF4F0]">Transparency Note:</strong> Staff seat limits and multi-branch enforcement are stored as configuration values for upcoming Phase 3+ backend enforcement. Plans with assigned businesses are archived instead of deleted to keep historical records intact.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {adminStore.plans.map((plan) => {
            const assignedCount = adminStore.subscriptions.filter((s) => s.plan_id === plan.id).length;
            return (
              <Card
                key={plan.id}
                className={`p-6 flex flex-col justify-between gap-5 ${plan.is_archived ? 'opacity-65' : ''}`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-[10px] bg-[#D1FAE5]/70 dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <CardTitle>{plan.name}</CardTitle>
                        <p className="text-[11px] font-mono text-[#64748B] dark:text-[#8BA399]">
                          {plan.code} · {plan.is_archived ? 'Archived' : plan.is_active ? 'Active' : 'Inactive'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                      {formatCurrencyPhp(plan.price_monthly)}
                      <span className="text-sm font-normal text-[#64748B] dark:text-[#94ABA0]"> / month</span>
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums mt-0.5">
                      {formatCurrencyPhp(plan.price_annual)} / year
                    </p>
                  </div>

                  <CardDescription>{plan.description}</CardDescription>

                  <dl className="space-y-2 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94ABA0]">Max Branches</dt>
                      <dd className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">{plan.max_branches}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94ABA0]">Max Loyalty Campaigns</dt>
                      <dd className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">{plan.max_campaigns}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94ABA0]">Max Staff Seats</dt>
                      <dd className="font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">{plan.max_staff}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94ABA0]">Analytics Tier</dt>
                      <dd className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{plan.analytics_tier}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94ABA0]">Assigned Businesses</dt>
                      <dd className="font-semibold tabular-nums text-[#087F5B] dark:text-[#34D399]">{assignedCount}</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    leftIcon={<PencilLine className="w-3.5 h-3.5" />}
                    onClick={() => openEdit(plan)}
                  >
                    Edit Plan
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={plan.is_archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                    onClick={() => handleArchiveToggle(plan)}
                  >
                    {plan.is_archived ? 'Restore' : 'Archive'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={draft.id ? `Edit ${draft.name} Plan` : 'Create Subscription Plan'}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Plan Code"
              required
              placeholder="e.g., GROWTH"
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value.toUpperCase() })}
            />
            <Input
              label="Plan Name"
              required
              placeholder="e.g., Growth"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </div>
          <Textarea
            label="Description"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Monthly Price (PHP)"
              type="number"
              min={0}
              value={draft.price_monthly}
              onChange={(e) => setDraft({ ...draft, price_monthly: Number(e.target.value) })}
            />
            <Input
              label="Annual Price (PHP)"
              type="number"
              min={0}
              value={draft.price_annual}
              onChange={(e) => setDraft({ ...draft, price_annual: Number(e.target.value) })}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Max Branches"
              type="number"
              min={1}
              value={draft.max_branches}
              onChange={(e) => setDraft({ ...draft, max_branches: Number(e.target.value) })}
            />
            <Input
              label="Max Campaigns"
              type="number"
              min={1}
              value={draft.max_campaigns}
              onChange={(e) => setDraft({ ...draft, max_campaigns: Number(e.target.value) })}
            />
            <Input
              label="Max Staff"
              type="number"
              min={1}
              value={draft.max_staff}
              onChange={(e) => setDraft({ ...draft, max_staff: Number(e.target.value) })}
            />
          </div>
          <Input
            label="Analytics Tier Label"
            value={draft.analytics_tier}
            onChange={(e) => setDraft({ ...draft, analytics_tier: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm text-[#14251F] dark:text-[#EDF4F0] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.is_active}
              onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
              className="w-4 h-4 accent-[#087F5B]"
            />
            <span>Active for new manual assignments</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleSave}>Save Plan</Button>
          </div>
        </div>
      </Modal>
    </AdminShell>
  );
}
