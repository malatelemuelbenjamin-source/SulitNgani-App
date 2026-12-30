import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  QrCode,
  ReceiptText,
  RotateCcw,
  Search,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { PromotionPermissionGuard } from '@/src/components/promotion/PromotionPermissionGuard';
import { CouponReversalDialog } from '@/src/components/promotion/CouponReversalDialog';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import {
  fetchBusinessCouponRedemptions,
  reverseCouponRedemption,
} from '@/src/services/promotion/couponService';
import { formatPhp } from '@/src/services/promotion/discountCalculator';
import { cn } from '@/src/lib/utilities/helpers';
import type { CouponRedemptionTransaction } from '@/src/types/promotion';

export function BusinessCouponRedemptionsPage() {
  const { id } = useParams<{ id?: string }>();
  const { user, business } = useAuth();
  const { selectedBranch, authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [transactions, setTransactions] = useState<CouponRedemptionTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'COUPON_REDEEMED' | 'COUPON_REVERSED'>('all');

  const [reversalOpen, setReversalOpen] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [reversalError, setReversalError] = useState<string | null>(null);

  useDocumentMeta({
    title: id ? 'Coupon Redemption Receipt | SulitNgani' : 'Coupon Redemption Ledger | SulitNgani',
    description: 'Immutable coupon redemption and compensating reversal transaction ledger.',
    noIndex: true,
  });

  const canReverse = useMemo(() => {
    if (!user || !business) return false;
    if (isSupabaseConfigured) return true;
    try {
      const access = resolveActorBusinessAccess(user.id, business.id);
      return access.isOwner || access.permissions.includes('coupons.reverse');
    } catch {
      return false;
    }
  }, [user, business, db]);

  const load = useCallback(async () => {
    if (!user || !business) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchBusinessCouponRedemptions({
        actorId: user.id,
        businessId: business.id,
        branchId:
          id ? 'all' : branchFilter !== 'all' ? branchFilter : selectedBranch?.id || 'all',
      });
      setTransactions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load coupon ledger.');
    } finally {
      setLoading(false);
    }
  }, [user, business, id, branchFilter, selectedBranch?.id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.transaction_type !== typeFilter) return false;
      if (branchFilter !== 'all' && tx.branch_id !== branchFilter) return false;
      if (!q) return true;
      return (
        tx.transaction_reference.toLowerCase().includes(q) ||
        tx.coupon_code.toLowerCase().includes(q) ||
        tx.customer_display_name.toLowerCase().includes(q) ||
        tx.promotion_snapshot.title.toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, branchFilter, search]);

  const detailTx = id ? transactions.find((t) => t.id === id) || null : null;
  const alreadyReversed = useMemo(() => {
    if (!detailTx) return false;
    return transactions.some(
      (t) =>
        t.original_transaction_id === detailTx.id && t.transaction_type === 'COUPON_REVERSED'
    );
  }, [detailTx, transactions]);

  const handleConfirmReversal = async (reason: string) => {
    if (!user || !business || !detailTx) return;
    setReversing(true);
    setReversalError(null);
    try {
      const rev = await reverseCouponRedemption({
        actorId: user.id,
        businessId: business.id,
        transactionId: detailTx.id,
        reason,
      });
      setReversalOpen(false);
      showToast({
        type: 'success',
        title: 'Redemption reversed',
        description: `Compensating reversal ${rev.transaction_reference} recorded.`,
      });
      await load();
    } catch (err) {
      setReversalError(err instanceof Error ? err.message : 'Unable to reverse redemption.');
    } finally {
      setReversing(false);
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Coupons', to: '/business/coupons' },
        ...(id
          ? [
              { label: 'Coupon Ledger', to: '/business/coupons/redemptions' },
              { label: detailTx?.transaction_reference || 'Receipt' },
            ]
          : [{ label: 'Coupon Ledger' }]),
      ]}
    >
      <PromotionPermissionGuard
        requiredPermissions={['coupons.history', 'coupons.view']}
        fallbackTitle="Coupon Ledger Restricted"
        fallbackDescription="Your role does not include permission to inspect coupon redemption history."
      >
        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Loading coupon ledger..." />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load coupon ledger"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : id ? (
          detailTx ? (
            <div className="space-y-6 max-w-3xl">
              <Link
                to="/business/coupons/redemptions"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Coupon Ledger
              </Link>

              <PageHeader
                title={detailTx.promotion_snapshot.title}
                description={`Reference ${detailTx.transaction_reference} · Recorded in Asia/Manila time`}
                action={
                  canReverse &&
                  detailTx.transaction_type === 'COUPON_REDEEMED' &&
                  !alreadyReversed ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                      onClick={() => {
                        setReversalError(null);
                        setReversalOpen(true);
                      }}
                    >
                      Reverse Redemption
                    </Button>
                  ) : null
                }
              />

              <Card className="p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EEF2EF] dark:border-[#1E312A]">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-xs font-bold',
                      detailTx.transaction_type === 'COUPON_REVERSED'
                        ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] dark:bg-[#2A1414] dark:text-[#FCA5A5] dark:border-[#7F1D1D]'
                        : 'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7] dark:bg-[#113125] dark:text-[#6EE7B7] dark:border-[#1E5942]'
                    )}
                  >
                    {detailTx.transaction_type === 'COUPON_REVERSED' ? (
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {detailTx.transaction_type === 'COUPON_REVERSED'
                      ? 'Compensating Reversal'
                      : alreadyReversed
                        ? 'Redeemed (Reversed)'
                        : 'Coupon Redeemed'}
                  </span>
                  <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                    {formatManilaDateTime(detailTx.created_at)}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Customer</dt>
                    <dd className="font-semibold">{detailTx.customer_display_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Coupon Code</dt>
                    <dd className="font-mono font-bold">{detailTx.coupon_code}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Branch</dt>
                    <dd className="font-semibold">{detailTx.branch_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Processed By</dt>
                    <dd className="font-semibold">{detailTx.operator_name}</dd>
                  </div>
                  {detailTx.purchase_amount !== null && (
                    <div>
                      <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Purchase Amount</dt>
                      <dd className="font-semibold tabular-nums">{formatPhp(detailTx.purchase_amount)}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Discount Recorded</dt>
                    <dd className="font-bold text-[#087F5B] dark:text-[#34D399] tabular-nums">
                      {detailTx.discount_amount > 0
                        ? `-${formatPhp(detailTx.discount_amount)}`
                        : 'Free Item / BOGO'}
                    </dd>
                  </div>
                  {detailTx.final_amount !== null && (
                    <div>
                      <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Final Amount</dt>
                      <dd className="font-extrabold text-[#064E3B] dark:text-[#A7F3D0] tabular-nums">
                        {formatPhp(detailTx.final_amount)}
                      </dd>
                    </div>
                  )}
                  {detailTx.receipt_reference && (
                    <div>
                      <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Receipt Reference</dt>
                      <dd className="font-mono">{detailTx.receipt_reference}</dd>
                    </div>
                  )}
                </dl>

                {detailTx.transaction_note && (
                  <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3 text-xs">
                    <span className="font-semibold">Staff Note: </span>
                    {detailTx.transaction_note}
                  </div>
                )}

                {detailTx.reversal_reason && (
                  <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-3 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                    <strong>Reversal Reason:</strong> {detailTx.reversal_reason}
                  </div>
                )}

                <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                  Audit Policy: Coupon redemption ledger entries are permanent and immutable. SulitNgani records promotional discounts only and does not process purchase payments.
                </p>
              </Card>

              <CouponReversalDialog
                open={reversalOpen}
                transactionReference={detailTx.transaction_reference}
                isSubmitting={reversing}
                error={reversalError}
                onClose={() => setReversalOpen(false)}
                onConfirm={(reason) => void handleConfirmReversal(reason)}
              />
            </div>
          ) : (
            <EmptyState
              icon={<ReceiptText className="w-6 h-6" aria-hidden="true" />}
              title="Transaction not found"
              description="This coupon redemption receipt does not exist or is outside your authorized branches."
              action={
                <Link to="/business/coupons/redemptions">
                  <Button variant="outline" size="sm">
                    Back to Ledger
                  </Button>
                </Link>
              }
            />
          )
        ) : (
          <div className="space-y-6">
            <PageHeader
              title="Coupon Redemption Ledger"
              description="Immutable history of verified coupon redemptions and compensating reversals."
              action={
                <Link to="/business/coupons/redeem">
                  <Button variant="primary" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                    Redeem Coupon
                  </Button>
                </Link>
              }
            />

            <Card className="p-4 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search reference, coupon code, customer, or promotion..."
                  className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] text-xs"
                />
              </div>
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter by branch"
                className="h-10 px-3 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] text-xs font-medium"
              >
                <option value="all">All Authorized Branches</option>
                {authorizedBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.branch_name}
                  </option>
                ))}
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                aria-label="Filter by transaction type"
                className="h-10 px-3 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] text-xs font-medium"
              >
                <option value="all">All Entries</option>
                <option value="COUPON_REDEEMED">Redemptions Only</option>
                <option value="COUPON_REVERSED">Reversals Only</option>
              </select>
            </Card>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<ReceiptText className="w-6 h-6" aria-hidden="true" />}
                title="No coupon transactions yet"
                description="Verified coupon redemptions and compensating reversals will appear here."
                action={
                  <Link to="/business/coupons/redeem">
                    <Button variant="primary" size="sm">
                      Open Coupon Scanner
                    </Button>
                  </Link>
                }
              />
            ) : (
              <Card className="p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F7F9F7] dark:bg-[#0F1C18] border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B] dark:text-[#94ABA0]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Reference</th>
                        <th className="px-4 py-3 font-semibold">Promotion / Coupon</th>
                        <th className="px-4 py-3 font-semibold">Customer</th>
                        <th className="px-4 py-3 font-semibold">Branch</th>
                        <th className="px-4 py-3 font-semibold">Discount</th>
                        <th className="px-4 py-3 font-semibold">Type</th>
                        <th className="px-4 py-3 font-semibold">Date (Manila)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                      {filtered.map((tx) => {
                        const isRev = tx.transaction_type === 'COUPON_REVERSED';
                        return (
                          <tr
                            key={tx.id}
                            className="hover:bg-[#F7F9F7]/70 dark:hover:bg-[#162721]/50"
                          >
                            <td className="px-4 py-3 font-mono font-bold">
                              <Link
                                to={`/business/coupons/redemptions/${tx.id}`}
                                className="text-[#087F5B] dark:text-[#34D399] hover:underline"
                              >
                                {tx.transaction_reference}
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                                {tx.promotion_snapshot.title}
                              </p>
                              <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94ABA0]">
                                {tx.coupon_code}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-medium">{tx.customer_display_name}</td>
                            <td className="px-4 py-3 text-[#64748B] dark:text-[#94ABA0]">
                              {tx.branch_name}
                            </td>
                            <td className="px-4 py-3 tabular-nums font-bold text-[#087F5B] dark:text-[#34D399]">
                              {tx.discount_amount > 0 ? `-${formatPhp(tx.discount_amount)}` : 'Free Item'}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[10px] font-bold',
                                  isRev
                                    ? 'bg-[#FEF2F2] text-[#DC2626] dark:bg-[#2A1414] dark:text-[#F87171]'
                                    : 'bg-[#D1FAE5] text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0]'
                                )}
                              >
                                {isRev ? 'Reversed' : 'Redeemed'}
                              </span>
                            </td>
                            <td className="px-4 py-3 tabular-nums text-[#64748B] dark:text-[#94ABA0]">
                              {formatManilaDateTime(tx.created_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}
      </PromotionPermissionGuard>
    </BusinessDashboardLayout>
  );
}
