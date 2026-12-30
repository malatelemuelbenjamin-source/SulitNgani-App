import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Gift,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { RewardPermissionGuard } from '@/src/components/reward/RewardPermissionGuard';
import { RedemptionReversalDialog } from '@/src/components/reward/RedemptionReversalDialog';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import {
  getRedemptionByIdSync,
  isRedemptionReversedSync,
} from '@/src/services/reward/rewardHistoryService';
import { reverseRewardRedemption } from '@/src/services/reward/rewardReversalService';
import { readLocalRewardStore } from '@/src/services/reward/rewardStorage';
import type { LoyaltyRewardRedemption } from '@/src/types/reward';

export function BusinessRedemptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [tx, setTx] = useState<LoyaltyRewardRedemption | null>(null);
  const [reversalEntry, setReversalEntry] = useState<LoyaltyRewardRedemption | null>(null);
  const [reverseDialogOpen, setReverseDialogOpen] = useState(false);
  const [isReversing, setIsReversing] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Redemption Receipt | SulitNgani',
    description: 'Inspect an immutable reward redemption receipt and perform authorized compensating reversals.',
    noIndex: true,
  });

  const refresh = useCallback(() => {
    if (!user?.id || !business?.id || !id) {
      setTx(null);
      setReversalEntry(null);
      return;
    }
    const found = getRedemptionByIdSync({
      actorId: user.id,
      businessId: business.id,
      redemptionId: id,
    });
    setTx(found);

    if (found && found.transaction_type === 'REWARD_REDEEMED') {
      const store = readLocalRewardStore();
      const rev =
        store.redemptions.find(
          (r) =>
            r.transaction_type === 'REWARD_REVERSED' &&
            r.original_redemption_id === found.id
        ) || null;
      setReversalEntry(rev);
    } else {
      setReversalEntry(null);
    }
  }, [user?.id, business?.id, id]);

  useEffect(() => {
    refresh();
  }, [refresh, db]);

  let canReverse = false;
  if (user?.id && business?.id && tx && tx.transaction_type === 'REWARD_REDEEMED') {
    try {
      const access = resolveActorBusinessAccess(user.id, business.id);
      const hasPerm = access.isOwner || access.permissions.includes('rewards.reverse');
      const notYetReversed = !isRedemptionReversedSync(tx.id);
      canReverse = hasPerm && notYetReversed;
    } catch {
      canReverse = false;
    }
  }

  const handleConfirmReversal = async (reason: string) => {
    if (!user?.id || !business?.id || !tx) return;
    setIsReversing(true);
    setReverseError(null);
    try {
      const res = await reverseRewardRedemption({
        actorId: user.id,
        businessId: business.id,
        originalRedemptionId: tx.id,
        reason,
      });
      setReverseDialogOpen(false);
      showToast({
        type: 'success',
        title: 'Redemption reversed',
        description: `Recorded compensating entry ${res.reversal.transaction_reference}. Stamps were not restored.`,
      });
      refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reverse redemption.';
      setReverseError(msg);
      showToast({ type: 'error', title: 'Reversal failed', description: msg });
    } finally {
      setIsReversing(false);
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Redemptions', to: '/business/rewards/redemptions' },
        { label: tx?.transaction_reference || 'Receipt' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <Link
          to="/business/rewards/redemptions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Redemptions</span>
        </Link>

        <RewardPermissionGuard requiredPermissions={['rewards.view', 'rewards.history']}>
          {!tx ? (
            <EmptyState
              icon={<Gift className="w-6 h-6" aria-hidden="true" />}
              title="Receipt not found"
              description="This redemption transaction does not exist or belongs to a branch outside your authorization."
              action={
                <Link to="/business/rewards/redemptions">
                  <Button variant="primary" size="sm">
                    Return to History
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-5">
              <Card className="p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EEF2EF] dark:border-[#1E312A] pb-5">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94ABA0]">
                      {tx.transaction_type === 'REWARD_REVERSED'
                        ? 'Compensating Reversal Entry'
                        : 'Immutable Redemption Receipt'}
                    </p>
                    <h1 className="font-mono text-2xl font-extrabold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
                      {tx.transaction_reference}
                    </h1>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                      {formatManilaDateTime(tx.created_at)} (Asia/Manila)
                    </p>
                  </div>

                  <span
                    className={
                      tx.transaction_type === 'REWARD_REVERSED' || reversalEntry
                        ? 'inline-flex items-center gap-1.5 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA] dark:bg-[#2A1414] dark:border-[#7F1D1D] px-3 py-1.5 text-xs font-bold text-[#991B1B] dark:text-[#FCA5A5]'
                        : 'inline-flex items-center gap-1.5 rounded-[8px] bg-[#D1FAE5] border border-[#6EE7B7] dark:bg-[#133829] dark:border-[#1E5942] px-3 py-1.5 text-xs font-bold text-[#064E3B] dark:text-[#6EE7B7]'
                    }
                  >
                    {tx.transaction_type === 'REWARD_REVERSED' || reversalEntry ? (
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {tx.transaction_type === 'REWARD_REVERSED'
                      ? 'Reversal Record'
                      : reversalEntry
                        ? 'Reversed'
                        : 'Completed'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Customer</p>
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {tx.customer_display_name}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Branch</p>
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {tx.branch_name}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Reward (Snapshot)</p>
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {tx.reward_snapshot.reward_name}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Campaign</p>
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {tx.campaign_name}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">Processed By</p>
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {tx.operator_name}
                    </p>
                  </div>
                  {tx.receipt_reference && (
                    <div className="space-y-0.5">
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">POS / Receipt Ref</p>
                      <p className="font-mono font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        {tx.receipt_reference}
                      </p>
                    </div>
                  )}
                </div>

                {tx.transaction_note && (
                  <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0B1512] border border-[#E2E8E4] dark:border-[#233830] p-3.5 text-xs">
                    <p className="font-semibold text-[#64748B] dark:text-[#94ABA0] mb-1">
                      Counter Note
                    </p>
                    <p className="text-[#14251F] dark:text-[#EDF4F0]">{tx.transaction_note}</p>
                  </div>
                )}

                {tx.reversal_reason && (
                  <div className="rounded-[12px] bg-[#FEF2F2] dark:bg-[#2A1414] border border-[#FECACA] dark:border-[#7F1D1D] p-3.5 text-xs">
                    <p className="font-semibold text-[#991B1B] dark:text-[#FCA5A5] mb-1">
                      Reversal Reason
                    </p>
                    <p className="text-[#7F1D1D] dark:text-[#FECACA]">{tx.reversal_reason}</p>
                  </div>
                )}

                {reversalEntry && (
                  <div className="rounded-[14px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2]/70 dark:bg-[#2A1414]/60 p-4 space-y-1 text-xs">
                    <p className="font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                      Compensating Reversal Recorded ({reversalEntry.transaction_reference})
                    </p>
                    <p className="text-[#7F1D1D] dark:text-[#FECACA]">
                      By {reversalEntry.operator_name} on {formatManilaDateTime(reversalEntry.created_at)}
                    </p>
                    <p className="text-[#7F1D1D] dark:text-[#FECACA]">
                      Reason: {reversalEntry.reversal_reason}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                    Ledger records are append-only and cannot be edited or deleted.
                  </p>

                  {canReverse && (
                    <Button
                      variant="destructive"
                      size="sm"
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                      onClick={() => {
                        setReverseError(null);
                        setReverseDialogOpen(true);
                      }}
                    >
                      Reverse Redemption
                    </Button>
                  )}
                </div>
              </Card>

              <RedemptionReversalDialog
                redemption={reverseDialogOpen ? tx : null}
                isSubmitting={isReversing}
                error={reverseError}
                onCancel={() => {
                  if (!isReversing) setReverseDialogOpen(false);
                }}
                onConfirm={(reason) => void handleConfirmReversal(reason)}
              />
            </div>
          )}
        </RewardPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
