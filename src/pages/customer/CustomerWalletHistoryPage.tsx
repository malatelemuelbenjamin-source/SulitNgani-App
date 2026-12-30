import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, History, MinusCircle, PlusCircle } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CustomerEmptyState } from '@/src/components/customer/CustomerFeedback';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { subscribeLocalDb } from '@/src/services/localDb';
import { fetchCustomerStampHistory } from '@/src/services/stamp/stampHistoryService';
import { getStampDataMode } from '@/src/services/stamp/stampStorage';
import type { LoyaltyStampTransaction } from '@/src/types/stamp';

export function CustomerWalletHistoryPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { walletCards } = useCustomerData(user?.id);
  const dataMode = getStampDataMode();

  const card = walletCards.find((w) => w.wallet_card.id === id) || null;
  const [history, setHistory] = useState<LoyaltyStampTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    if (!user?.id || !id) {
      setHistory([]);
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const rows = await fetchCustomerStampHistory({
        customerId: user.id,
        walletCardId: id,
      });
      setHistory(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load stamp history.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, id]);

  useEffect(() => {
    void loadHistory();
    if (dataMode === 'local') {
      return subscribeLocalDb(() => void loadHistory());
    }
    return undefined;
  }, [loadHistory, dataMode]);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'My Wallet', to: '/customer/wallet' },
        { label: card?.campaign_name || 'Card', to: id ? `/customer/wallet/${id}` : '/customer/wallet' },
        { label: 'Stamp History' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <Link
          to={id ? `/customer/wallet/${id}` : '/customer/wallet'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] transition-colors min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Card</span>
        </Link>

        <PageHeader
          title="Stamp History"
          description={
            card
              ? `${card.campaign_name} · ${card.collected_stamps} / ${card.required_stamps} stamps`
              : 'Verified stamp issuance and adjustment records for this loyalty card.'
          }
        />

        {loading ? (
          <LoadingSpinner label="Loading stamp history..." />
        ) : error ? (
          <ErrorState
            title="Could not load history"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void loadHistory()}>
                Retry
              </Button>
            }
          />
        ) : history.length === 0 ? (
          <CustomerEmptyState
            icon={<History className="w-6 h-6" aria-hidden="true" />}
            title="No stamp transactions yet"
            description="Show your QR code at a participating branch to earn your first verified stamp."
            action={
              id ? (
                <Link to={`/customer/wallet/${id}/qr`}>
                  <Button variant="primary">Show My QR Code</Button>
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] divide-y divide-[#E2E8E4] dark:divide-[#233830]">
            {history.map((tx) => {
              const isReversed = tx.transaction_type === 'STAMP_REVERSED';
              const manilaDate = new Date(tx.created_at).toLocaleString('en-PH', {
                timeZone: 'Asia/Manila',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });

              return (
                <div key={tx.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={
                        isReversed
                          ? 'w-10 h-10 rounded-[12px] bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1414] dark:text-[#F87171] flex items-center justify-center shrink-0'
                          : 'w-10 h-10 rounded-[12px] bg-[#D1FAE5] text-[#087F5B] dark:bg-[#1D4334] dark:text-[#34D399] flex items-center justify-center shrink-0'
                      }
                    >
                      {isReversed ? (
                        <MinusCircle className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <PlusCircle className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                        {isReversed ? 'Stamp Reversed' : 'Stamp Added'}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-[#A9BCB3]">
                        {tx.business_name} · {tx.branch_name}
                      </p>
                      {tx.reversal_reason && (
                        <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                          Reason: {tx.reversal_reason}
                        </p>
                      )}
                      <p className="text-[11px] text-[#64748B] dark:text-[#8BA399] tabular-nums">
                        {manilaDate} · Ref {tx.transaction_ref}
                      </p>
                    </div>
                  </div>
                  <span
                    className={
                      isReversed
                        ? 'text-base font-bold tabular-nums text-[#DC2626] dark:text-[#F87171] shrink-0'
                        : 'text-base font-bold tabular-nums text-[#087F5B] dark:text-[#34D399] shrink-0'
                    }
                  >
                    {tx.stamp_delta > 0 ? `+${tx.stamp_delta}` : tx.stamp_delta}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
