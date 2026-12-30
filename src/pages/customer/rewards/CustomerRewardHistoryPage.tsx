import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, History, RotateCcw } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { fetchCustomerRewardHistory } from '@/src/services/reward/rewardHistoryService';
import type { LoyaltyRewardRedemption } from '@/src/types/reward';

export function CustomerRewardHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const db = useLocalDb();

  const [items, setItems] = useState<LoyaltyRewardRedemption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Reward History | SulitNgani',
    description: 'View immutable redemption and reversal entries for your reward.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCustomerRewardHistory({
        customerId: user.id,
        rewardId: id,
      });
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reward history.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'My Rewards', to: '/customer/rewards' },
        { label: 'History' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <Link
          to={id ? `/customer/rewards/${id}` : '/customer/rewards'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Reward</span>
        </Link>

        <PageHeader
          title="Reward History"
          description="Immutable ledger of redemptions and authorized reversals recorded for this reward."
        />

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Could not load history"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : items.length === 0 ? (
          <CustomerEmptyState
            icon={<History className="w-6 h-6" aria-hidden="true" />}
            title="No redemption events yet"
            description="When this reward is redeemed at a participating branch, your permanent receipt will appear here."
          />
        ) : (
          <div className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
            {items.map((tx) => {
              const isReversal = tx.transaction_type === 'REWARD_REVERSED';
              return (
                <article key={tx.id} className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={
                        isReversal
                          ? 'w-10 h-10 rounded-[12px] bg-[#FEF2F2] dark:bg-[#2A1414] text-[#DC2626] dark:text-[#F87171] flex items-center justify-center shrink-0'
                          : 'w-10 h-10 rounded-[12px] bg-[#D1FAE5] dark:bg-[#133829] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0'
                      }
                    >
                      {isReversal ? (
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                        {isReversal ? 'Redemption Reversed' : 'Reward Redeemed'}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#A9BCB3]">
                        {tx.reward_snapshot.reward_name} · {tx.branch_name}
                      </p>
                      <p className="font-mono text-[11px] font-semibold text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                        Ref: {tx.transaction_reference}
                        {tx.receipt_reference ? ` · Receipt: ${tx.receipt_reference}` : ''}
                      </p>
                      {tx.reversal_reason && (
                        <p className="text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                          Reason: {tx.reversal_reason}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                    {formatManilaDateTime(tx.created_at)}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
