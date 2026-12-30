import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { BillingModeBanner } from '@/src/components/billing/BillingModeBanner';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { SubscriptionStatusBadge } from '@/src/components/billing/BillingStatusBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBillingStore } from '@/src/hooks/useBillingStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  adminUpdateSubscriptionStatus,
  evaluateSubscriptionLifecycles,
  extendBusinessTrial,
  formatBillingManilaDate,
  formatBillingPhp,
  getBillingRolloutSettings,
  listAllSubscriptions,
  updateBillingRolloutSettings,
} from '@/src/services/billing';
import type { BillingRolloutMode, BusinessSubscription } from '@/src/types/billing';

export function AdminBillingSubscriptionsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  useBillingStore();

  const [statusFilter, setStatusFilter] = useState('all');
  const [activeSub, setActiveSub] = useState<BusinessSubscription | null>(null);
  const [actionType, setActionType] = useState<'extend_trial' | 'suspend' | 'reactivate' | 'cancel'>('suspend');
  const [extraDays, setExtraDays] = useState(7);
  const [reason, setReason] = useState('');

  useDocumentMeta({
    title: 'Billing Subscriptions | SulitNgani Super Admin',
    description: 'Manage business subscriptions, rollout policy, trial extensions, and status changes.',
    noIndex: true,
  });

  if (!user) return null;

  const settings = getBillingRolloutSettings();
  const allSubs = listAllSubscriptions();
  const filtered = allSubs.filter((s) => (statusFilter === 'all' ? true : s.status === statusFilter));

  const getBizName = (businessId: string) =>
    db.businesses.find((b) => b.id === businessId)?.business_name || businessId;

  const handleRolloutChange = (mode: BillingRolloutMode) => {
    try {
      updateBillingRolloutSettings(user.id, { rollout_mode: mode });
      showToast({
        type: 'success',
        title: 'Rollout policy updated',
        description:
          mode === 'enforce_all'
            ? 'Entitlement checks now strictly enforce plan access for all businesses.'
            : 'Grandfathered advisory mode keeps existing unassigned businesses unlocked.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update rollout mode.',
      });
    }
  };

  const handleEvaluate = () => {
    const res = evaluateSubscriptionLifecycles();
    showToast({
      type: 'info',
      title: 'Lifecycle check complete',
      description: `${res.warnedCount} warning(s), ${res.graceEnteredCount} grace period, ${res.expiredCount} expired.`,
    });
  };

  const openModal = (sub: BusinessSubscription, action: typeof actionType) => {
    setActiveSub(sub);
    setActionType(action);
    setExtraDays(7);
    setReason('');
  };

  const handleConfirmAction = () => {
    if (!activeSub) return;
    try {
      if (actionType === 'extend_trial') {
        extendBusinessTrial({
          adminId: user.id,
          businessId: activeSub.business_id,
          extraDays,
          reason,
        });
        showToast({
          type: 'success',
          title: 'Trial extended',
          description: `Extended by ${extraDays} days and recorded in audit ledger.`,
        });
      } else {
        adminUpdateSubscriptionStatus({
          adminId: user.id,
          businessId: activeSub.business_id,
          action: actionType,
          reason,
        });
        showToast({
          type: 'success',
          title: `Subscription ${actionType}d`,
          description: 'Status updated and logged in immutable audit ledger.',
        });
      }
      setActiveSub(null);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Check reason and status transition.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Subscriptions' },
      ]}
    >
      <AdminBillingGuard permission="billing.subscriptions.manage">
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                Business Subscriptions
              </h1>
              <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
                Manage active trials, paid memberships, grace periods, suspensions, and rollout enforcement policy.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={handleEvaluate}
            >
              Run Lifecycle Check
            </Button>
          </div>

          <BillingModeBanner variant="admin" />

          {/* Explicit Entitlement Rollout Setting */}
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold inline-flex items-center gap-1.5 text-[#14251F] dark:text-[#EDF4F0]">
                <ShieldAlert className="w-4 h-4 text-[#087F5B]" />
                Entitlement Rollout Policy
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                Prevents silently locking out existing businesses during Phase 10 migration.
              </p>
            </div>
            <select
              value={settings.rollout_mode}
              onChange={(e) => handleRolloutChange(e.target.value as BillingRolloutMode)}
              aria-label="Entitlement rollout policy"
              className="h-9 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] text-xs font-bold"
            >
              <option value="grandfathered_advisory">Grandfathered Advisory (Default)</option>
              <option value="enforce_all">Strict Enforce All Businesses</option>
            </select>
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardHeader className="mb-0">
                <CardTitle>All Subscriptions ({filtered.length})</CardTitle>
                <CardDescription>Zero fake paid subscriptions are seeded automatically</CardDescription>
              </CardHeader>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'TRIAL', label: 'Trial' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
                  { value: 'GRACE_PERIOD', label: 'Grace Period' },
                  { value: 'EXPIRED', label: 'Expired' },
                  { value: 'SUSPENDED', label: 'Suspended' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
              />
            </div>

            {filtered.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">
                No subscriptions match the selected filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                      <th className="py-2 pr-4 font-semibold">Business</th>
                      <th className="py-2 pr-4 font-semibold">Plan Snapshot</th>
                      <th className="py-2 pr-4 font-semibold">Status</th>
                      <th className="py-2 pr-4 font-semibold text-right">Agreed Price</th>
                      <th className="py-2 pr-4 font-semibold">Period End</th>
                      <th className="py-2 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {filtered.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4">
                          <Link
                            to={`/admin/businesses/${s.business_id}`}
                            className="font-semibold text-[#14251F] dark:text-[#EDF4F0] hover:text-[#087F5B]"
                          >
                            {getBizName(s.business_id)}
                          </Link>
                        </td>
                        <td className="py-3 pr-4">
                          {s.plan_name} <span className="font-mono text-[#64748B]">v{s.plan_version} · {s.billing_cycle}</span>
                        </td>
                        <td className="py-3 pr-4">
                          <SubscriptionStatusBadge status={s.status} />
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold tabular-nums">
                          {s.is_trial ? 'Free Trial' : formatBillingPhp(s.agreed_price_php)}
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap text-[#64748B]">
                          {formatBillingManilaDate(s.current_period_end)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {s.is_trial && (
                              <Button variant="outline" size="sm" onClick={() => openModal(s, 'extend_trial')}>
                                Extend Trial
                              </Button>
                            )}
                            {s.status !== 'SUSPENDED' && (
                              <Button variant="outline" size="sm" onClick={() => openModal(s, 'suspend')}>
                                Suspend
                              </Button>
                            )}
                            {(s.status === 'SUSPENDED' || s.status === 'CANCELLED') && (
                              <Button variant="primary" size="sm" onClick={() => openModal(s, 'reactivate')}>
                                Reactivate
                              </Button>
                            )}
                            {s.status !== 'CANCELLED' && (
                              <Button variant="outline" size="sm" onClick={() => openModal(s, 'cancel')}>
                                Cancel
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <Modal
          open={Boolean(activeSub)}
          onClose={() => setActiveSub(null)}
          title={
            actionType === 'extend_trial'
              ? 'Authorize Trial Extension'
              : actionType === 'suspend'
                ? 'Suspend Subscription'
                : actionType === 'reactivate'
                  ? 'Reactivate Subscription'
                  : 'Cancel Subscription'
          }
          description="Mandatory reason will be recorded permanently in the immutable billing audit ledger."
          maxWidth="sm"
        >
          <div className="space-y-4">
            {actionType === 'extend_trial' && (
              <Input
                label="Extra Trial Days (1–90)"
                type="number"
                min={1}
                max={90}
                value={extraDays}
                onChange={(e) => setExtraDays(Number(e.target.value))}
              />
            )}
            <Textarea
              label="Mandatory Reason"
              required
              placeholder="Explain why this subscription action is authorized..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setActiveSub(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmAction}>
                Confirm Action
              </Button>
            </div>
          </div>
        </Modal>
      </AdminBillingGuard>
    </AdminShell>
  );
}
