import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, QrCode, Search } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { ScannerPermissionGuard } from '@/src/components/stamp/ScannerPermissionGuard';
import { EmptyState, ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { fetchBusinessStampHistory } from '@/src/services/stamp/stampHistoryService';
import { getStampDataMode } from '@/src/services/stamp/stampStorage';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readBusinessStore } from '@/src/services/businessStore';
import type { LoyaltyStampTransaction, StampTransactionType } from '@/src/types/stamp';

function formatManila(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function StampHistoryPage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const db = useLocalDb();
  const isLocalMode = getStampDataMode() === 'local';

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('all');
  const [campaignId, setCampaignId] = useState('all');
  const [actorId, setActorId] = useState('all');
  const [transactionType, setTransactionType] = useState<'all' | StampTransactionType>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<LoyaltyStampTransaction[]>([]);
  const [total, setTotal] = useState(0);

  useDocumentMeta({
    title: 'Stamp History | SulitNgani',
    description: 'Audit and review digital stamp issuance and reversal transactions.',
    noIndex: true,
  });

  const campaigns = useMemo(() => {
    if (!business) return [];
    try {
      return readLoyaltyLocalStore().campaigns.filter((c) => c.business_id === business.id);
    } catch {
      return [];
    }
  }, [business, db]);

  const staffOptions = useMemo(() => {
    if (!business) return [];
    const options: { id: string; name: string }[] = [];
    const ownerProfile = db.profiles.find((p) => p.id === business.owner_id);
    options.push({
      id: business.owner_id,
      name: ownerProfile?.full_name || 'Business Owner',
    });
    try {
      const members = readBusinessStore().staff_records.filter(
        (s) => s.business_id === business.id && s.user_id
      );
      for (const m of members) {
        if (m.user_id && !options.some((o) => o.id === m.user_id)) {
          options.push({ id: m.user_id, name: m.full_name });
        }
      }
    } catch {
      // ignore if empty
    }
    return options;
  }, [business, db]);

  const load = useCallback(async () => {
    if (!user || !business) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBusinessStampHistory({
        actorId: user.id,
        businessId: business.id,
        filters: {
          search,
          branchId,
          campaignId,
          actorId,
          transactionType,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          page,
          pageSize,
        },
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load stamp transaction history.');
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [user, business, search, branchId, campaignId, actorId, transactionType, dateFrom, dateTo, page]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const resetFilters = () => {
    setSearch('');
    setBranchId('all');
    setCampaignId('all');
    setActorId('all');
    setTransactionType('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'QR Scanner', to: '/business/scanner' },
        { label: 'Stamp History' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="Stamp History"
          description="Immutable ledger of issued and reversed digital stamps across your authorized branches."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {isLocalMode && (
                <span className="inline-flex items-center rounded-full border border-[#F5B942]/60 bg-[#FFFBEB] dark:bg-[#2B1F0A] px-3 py-1 text-xs font-semibold text-[#92400E] dark:text-[#F5B942]">
                  Development Mode — Local Data
                </span>
              )}
              <Link to="/business/scanner">
                <Button variant="primary" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                  Open Scanner
                </Button>
              </Link>
            </div>
          }
        />

        <ScannerPermissionGuard requiredPermissions={['stamps.history.view', 'stamps.audit.view']}>
          {/* Filter Bar */}
          <div className="rounded-[20px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-[#5B6B64] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search ref, customer, campaign, receipt..."
                  className="w-full min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] pl-9 pr-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3] focus:outline-none focus:ring-2 focus:ring-[#087F5B]"
                />
              </div>

              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by branch"
                className="min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3]"
              >
                <option value="all">All Authorized Branches</option>
                {authorizedBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.branch_name}
                  </option>
                ))}
              </select>

              <select
                value={transactionType}
                onChange={(e) => {
                  setTransactionType(e.target.value as 'all' | StampTransactionType);
                  setPage(1);
                }}
                aria-label="Filter by transaction type"
                className="min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3]"
              >
                <option value="all">All Entry Types</option>
                <option value="STAMP_ISSUED">Stamp Issued (+1)</option>
                <option value="STAMP_REVERSED">Stamp Reversed (-1)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              {campaigns.length > 0 && (
                <select
                  value={campaignId}
                  onChange={(e) => {
                    setCampaignId(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by campaign"
                  className="min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3]"
                >
                  <option value="all">All Campaigns</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              {staffOptions.length > 0 && (
                <select
                  value={actorId}
                  onChange={(e) => {
                    setActorId(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by staff member"
                  className="min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3]"
                >
                  <option value="all">All Team Members</option>
                  {staffOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                aria-label="Date from"
                className="min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3]"
              />

              <div className="flex gap-2">
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Date to"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-3 text-sm text-[#0F1F1A] dark:text-[#F1F6F3]"
                />
                <Button type="button" variant="outline" size="sm" onClick={resetFilters} className="min-h-[44px]">
                  Clear
                </Button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <LoadingSpinner label="Loading stamp history..." />
            </div>
          ) : error ? (
            <ErrorState description={error} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<QrCode className="w-6 h-6" />}
              title="No stamp transactions found"
              description="Once you scan a customer’s QR code after a purchase, every issued and reversed stamp entry will appear here."
            />
          ) : (
            <div className="rounded-[20px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9F7] dark:bg-[#0F1C18] border-b border-[#E5EAE6] dark:border-[#1E332B] text-xs font-bold uppercase tracking-wider text-[#5B6B64] dark:text-[#98ABA3]">
                    <tr>
                      <th className="px-4 py-3">Ref</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Campaign</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Staff</th>
                      <th className="px-4 py-3">Entry</th>
                      <th className="px-4 py-3">Date (PHT)</th>
                      <th className="px-4 py-3 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {items.map((tx) => {
                      const isRev = tx.transaction_type === 'STAMP_REVERSED';
                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-[#F7F9F7] dark:hover:bg-[#162721] transition-colors"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-bold whitespace-nowrap">
                            {tx.transaction_ref}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#0F1F1A] dark:text-[#F1F6F3] whitespace-nowrap">
                            {tx.customer_display_name}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5B6B64] dark:text-[#98ABA3] max-w-[200px] truncate">
                            {tx.campaign_name}
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">{tx.branch_name}</td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">{tx.actor_name}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                                isRev
                                  ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1414] dark:text-[#F87171]'
                                  : 'bg-[#D1FAE5] text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                              }`}
                            >
                              {isRev ? 'Reversed (-1)' : 'Issued (+1)'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#5B6B64] dark:text-[#98ABA3] whitespace-nowrap tabular-nums">
                            {formatManila(tx.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <Link
                              to={`/business/scanner/transactions/${tx.id}`}
                              className="text-xs font-bold text-[#087F5B] dark:text-[#34D399] hover:underline"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5EAE6] dark:border-[#1E332B] px-4 py-3 text-xs text-[#5B6B64] dark:text-[#98ABA3]">
                <span className="tabular-nums">
                  Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total} transaction{total === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    leftIcon={<ChevronLeft className="w-4 h-4" />}
                  >
                    Previous
                  </Button>
                  <span className="font-semibold tabular-nums">
                    Page {page} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    rightIcon={<ChevronRight className="w-4 h-4" />}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </ScannerPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
