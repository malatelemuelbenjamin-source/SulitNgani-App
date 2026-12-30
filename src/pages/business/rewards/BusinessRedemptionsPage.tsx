import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gift,
  QrCode,
  RotateCcw,
  Search,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { RewardPermissionGuard } from '@/src/components/reward/RewardPermissionGuard';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import {
  fetchBusinessRedemptionMetrics,
  fetchBusinessRedemptions,
  isRedemptionReversedSync,
} from '@/src/services/reward/rewardHistoryService';
import { cn } from '@/src/lib/utilities/helpers';
import type { RewardType } from '@/src/types/loyalty';
import type {
  BusinessRedemptionMetrics,
  LoyaltyRewardRedemption,
} from '@/src/types/reward';

const PAGE_SIZE = 12;

export function BusinessRedemptionsPage() {
  const { user, business } = useAuth();
  const { authorizedBranches, selectedBranchId } = useBranchContext();
  const db = useLocalDb();

  const [metrics, setMetrics] = useState<BusinessRedemptionMetrics | null>(null);
  const [items, setItems] = useState<LoyaltyRewardRedemption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>(selectedBranchId || 'all');
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [rewardTypeFilter, setRewardTypeFilter] = useState<'all' | RewardType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'COMPLETED' | 'REVERSED'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useDocumentMeta({
    title: 'Reward Redemptions | SulitNgani',
    description: 'Review verified reward redemption metrics, branch totals, and immutable ledger history.',
    noIndex: true,
  });

  useEffect(() => {
    setBranchFilter(selectedBranchId || 'all');
    setPage(1);
  }, [selectedBranchId]);

  const campaigns = business
    ? readLoyaltyLocalStore().campaigns.filter((c) => c.business_id === business.id)
    : [];

  const load = useCallback(async () => {
    if (!user?.id || !business?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [m, list] = await Promise.all([
        fetchBusinessRedemptionMetrics({
          actorId: user.id,
          businessId: business.id,
          branchId: branchFilter,
        }),
        fetchBusinessRedemptions({
          actorId: user.id,
          businessId: business.id,
          filters: {
            branchId: branchFilter,
            campaignId: campaignFilter,
            rewardType: rewardTypeFilter,
            status: statusFilter,
            search,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            page,
            pageSize: PAGE_SIZE,
          },
        }),
      ]);
      setMetrics(m);
      setItems(list.items);
      setTotal(list.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load redemption history.');
    } finally {
      setLoading(false);
    }
  }, [
    user?.id,
    business?.id,
    branchFilter,
    campaignFilter,
    rewardTypeFilter,
    statusFilter,
    search,
    dateFrom,
    dateTo,
    page,
  ]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Redemptions' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="Reward Redemptions"
          description="Immutable ledger of redeemed and reversed customer rewards across your authorized branches."
          action={
            <Link to="/business/rewards/redeem">
              <Button variant="primary" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                Redeem Reward
              </Button>
            </Link>
          }
        />

        <RewardPermissionGuard requiredPermissions={['rewards.view', 'rewards.history']}>
          {/* Real KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Available Rewards', value: metrics?.available_rewards ?? 0, tone: 'text-[#B45309] dark:text-[#FBBF24]' },
              { label: 'Total Redeemed', value: metrics?.total_redeemed ?? 0, tone: 'text-[#14251F] dark:text-[#EDF4F0]' },
              { label: 'Redeemed Today', value: metrics?.redemptions_today ?? 0, tone: 'text-[#087F5B] dark:text-[#34D399]' },
              { label: 'This Month', value: metrics?.redemptions_this_month ?? 0, tone: 'text-[#087F5B] dark:text-[#34D399]' },
              { label: 'Reversed', value: metrics?.reversed_redemptions ?? 0, tone: 'text-[#DC2626] dark:text-[#F87171]' },
            ].map((stat) => (
              <Card key={stat.label} className="p-4 space-y-1">
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                  {stat.label}
                </p>
                <p className={`text-2xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</p>
              </Card>
            ))}
          </div>

          {/* Branch Totals */}
          {metrics && metrics.branch_totals.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Branch Totals
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {metrics.branch_totals.map((bt) => (
                  <div
                    key={bt.branch_id}
                    className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0B1512] p-3.5 flex items-center justify-between gap-2"
                  >
                    <p className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                      {bt.branch_name}
                    </p>
                    <div className="flex items-center gap-3 text-xs tabular-nums shrink-0">
                      <span className="font-bold text-[#087F5B] dark:text-[#34D399]">
                        {bt.redeemed_count} redeemed
                      </span>
                      {bt.reversed_count > 0 && (
                        <span className="font-semibold text-[#DC2626] dark:text-[#F87171]">
                          {bt.reversed_count} rev
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Filters */}
          <Card className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="relative lg:col-span-2">
                <Search
                  className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search reference, customer, reward..."
                  aria-label="Search redemptions"
                  className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                />
              </div>

              <select
                value={branchFilter}
                onChange={(e) => {
                  setBranchFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by branch"
                className="h-10 px-3 rounded-[10px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0]"
              >
                <option value="all">All Branches</option>
                {authorizedBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.branch_name}
                  </option>
                ))}
              </select>

              <select
                value={campaignFilter}
                onChange={(e) => {
                  setCampaignFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by campaign"
                className="h-10 px-3 rounded-[10px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0]"
              >
                <option value="all">All Campaigns</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={rewardTypeFilter}
                onChange={(e) => {
                  setRewardTypeFilter(e.target.value as 'all' | RewardType);
                  setPage(1);
                }}
                aria-label="Filter by reward type"
                className="h-10 px-3 rounded-[10px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0]"
              >
                <option value="all">All Types</option>
                <option value="free_product">Free Product</option>
                <option value="free_service">Free Service</option>
                <option value="percentage_discount">Percentage Discount</option>
                <option value="fixed_discount">Fixed Discount</option>
                <option value="custom_reward">Custom Reward</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | 'COMPLETED' | 'REVERSED');
                  setPage(1);
                }}
                aria-label="Filter by status"
                className="h-10 px-3 rounded-[10px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0]"
              >
                <option value="all">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="REVERSED">Reversed</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94ABA0]">
                <label htmlFor="rwd-date-from">From</label>
                <input
                  id="rwd-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 px-2.5 rounded-[8px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0]"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94ABA0]">
                <label htmlFor="rwd-date-to">To</label>
                <input
                  id="rwd-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 px-2.5 rounded-[8px] border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] text-xs text-[#14251F] dark:text-[#EDF4F0]"
                />
              </div>
              {(search || campaignFilter !== 'all' || rewardTypeFilter !== 'all' || statusFilter !== 'all' || dateFrom || dateTo) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setCampaignFilter('all');
                    setRewardTypeFilter('all');
                    setStatusFilter('all');
                    setDateFrom('');
                    setDateTo('');
                    setPage(1);
                  }}
                >
                  Clear Filters
                </Button>
              )}
            </div>
          </Card>

          {/* Table */}
          {error ? (
            <ErrorState
              description={error}
              action={
                <Button variant="outline" size="sm" onClick={() => void load()}>
                  Retry
                </Button>
              }
            />
          ) : loading ? (
            <Card className="p-8 text-center text-sm text-[#64748B] dark:text-[#94ABA0]">
              Loading redemption ledger...
            </Card>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Gift className="w-6 h-6" aria-hidden="true" />}
              title="No redemptions recorded yet"
              description="When customers claim unlocked rewards at your branches, every verified receipt will appear here."
              action={
                <Link to="/business/rewards/redeem">
                  <Button variant="primary" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                    Open Redemption Scanner
                  </Button>
                </Link>
              }
            />
          ) : (
            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F9F7] dark:bg-[#0F1C18] border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B] dark:text-[#94ABA0] uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Reward</th>
                      <th className="px-4 py-3 font-semibold">Branch</th>
                      <th className="px-4 py-3 font-semibold">Operator</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {items.map((tx) => {
                      const isRevEntry = tx.transaction_type === 'REWARD_REVERSED';
                      const wasReversed = !isRevEntry && isRedemptionReversedSync(tx.id);
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-[#F7F9F7] dark:hover:bg-[#162721] transition-colors"
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <Link
                              to={`/business/rewards/redemptions/${tx.id}`}
                              className="font-mono font-bold text-[#087F5B] dark:text-[#34D399] hover:underline tabular-nums"
                            >
                              {tx.transaction_reference}
                            </Link>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#14251F] dark:text-[#EDF4F0]">
                            {tx.customer_display_name}
                          </td>
                          <td className="px-4 py-3.5 text-[#14251F] dark:text-[#EDF4F0]">
                            <p className="font-semibold">{tx.reward_snapshot.reward_name}</p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                              {tx.campaign_name}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-[#475569] dark:text-[#A9BCB3]">
                            {tx.branch_name}
                          </td>
                          <td className="px-4 py-3.5 text-[#475569] dark:text-[#A9BCB3]">
                            {tx.operator_name}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[11px] font-semibold',
                                isRevEntry || wasReversed
                                  ? 'bg-[#FEF2F2] text-[#991B1B] dark:bg-[#2A1414] dark:text-[#FCA5A5]'
                                  : 'bg-[#D1FAE5] text-[#064E3B] dark:bg-[#133829] dark:text-[#6EE7B7]'
                              )}
                            >
                              {isRevEntry || wasReversed ? (
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              )}
                              {isRevEntry
                                ? 'Reversal Entry'
                                : wasReversed
                                  ? 'Reversed'
                                  : 'Completed'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right text-[#64748B] dark:text-[#94ABA0] tabular-nums whitespace-nowrap">
                            {formatManilaDateTime(tx.created_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-4 py-3 border-t border-[#EEF2EF] dark:border-[#1E312A] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                <span className="tabular-nums">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
                  >
                    Prev
                  </Button>
                  <span className="tabular-nums font-semibold">
                    {page} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </RewardPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
