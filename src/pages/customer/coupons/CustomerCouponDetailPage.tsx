import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  QrCode,
  Store,
  Ticket,
} from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CouponStatusBadge } from '@/src/components/promotion/PromotionBadges';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import {
  fetchCustomerCouponHistory,
  fetchCustomerCoupons,
} from '@/src/services/promotion/couponService';
import { formatPhp } from '@/src/services/promotion/discountCalculator';
import { cn } from '@/src/lib/utilities/helpers';
import type {
  CouponRedemptionTransaction,
  CustomerCouponView,
} from '@/src/types/promotion';

export function CustomerCouponDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const db = useLocalDb();

  const [view, setView] = useState<CustomerCouponView | null>(null);
  const [history, setHistory] = useState<CouponRedemptionTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: view ? `${view.coupon.coupon_code} | SulitNgani` : 'Coupon Detail | SulitNgani',
    description: 'Coupon snapshot terms, participating branches, and redemption history.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user?.id || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [coupons, txs] = await Promise.all([
        fetchCustomerCoupons(user.id),
        fetchCustomerCouponHistory({ customerId: user.id, couponId: id }),
      ]);
      setView(coupons.find((c) => c.coupon.id === id) || null);
      setHistory(txs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load coupon details.');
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
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'My Coupons', to: '/customer/coupons' },
        { label: view?.coupon.coupon_code || 'Detail' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <Link
          to="/customer/coupons"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to My Coupons
        </Link>

        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Loading coupon..." />
          </div>
        ) : error ? (
          <ErrorState title="Could not load coupon" description={error} />
        ) : !view ? (
          <EmptyState
            icon={<Ticket className="w-6 h-6" aria-hidden="true" />}
            title="Coupon not found"
            description="This coupon does not exist or belongs to another account."
            action={
              <Link to="/customer/coupons">
                <Button variant="outline" size="sm">
                  Back to Wallet
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <Card className="p-0 overflow-hidden">
              <div className="bg-gradient-to-br from-[#064E3B] to-[#087F5B] text-white p-6 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#D1FAE5]">
                    {view.business_logo_url ? (
                      <img
                        src={view.business_logo_url}
                        alt={view.business_name}
                        className="w-5 h-5 rounded-md object-cover bg-white shrink-0"
                      />
                    ) : (
                      <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    {view.business_name}
                  </span>
                  <CouponStatusBadge status={view.effective_status} />
                </div>
                <p className="text-2xl font-extrabold tabular-nums">{view.discount_label}</p>
                <h1 className="text-lg font-bold">{view.coupon.promotion_snapshot.title}</h1>
                <p className="font-mono text-xs text-[#D1FAE5]">{view.coupon.coupon_code}</p>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-sm text-[#334155] dark:text-[#C5D4CE]">
                  {view.coupon.promotion_snapshot.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3">
                    <p className="text-[#64748B] dark:text-[#94ABA0]">Claimed</p>
                    <p className="font-semibold tabular-nums">
                      {formatManilaDateTime(view.coupon.claimed_at)}
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3">
                    <p className="text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Expiration
                    </p>
                    <p className="font-semibold tabular-nums">
                      {view.coupon.expires_at
                        ? formatManilaDateTime(view.coupon.expires_at)
                        : 'No expiration set'}
                    </p>
                  </div>
                </div>

                {view.eligible_branches.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    <p className="font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94ABA0]">
                      Eligible Branches
                    </p>
                    {view.eligible_branches.map((br) => (
                      <p key={br.id} className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#087F5B] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          <strong>{br.branch_name}</strong> — {br.address}, {br.municipality}
                        </span>
                      </p>
                    ))}
                  </div>
                )}

                <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3.5 text-xs space-y-1">
                  <p className="font-bold">Snapshot Terms (Locked at Claim Time)</p>
                  <p className="text-[#475569] dark:text-[#A9BCB3]">
                    {view.coupon.promotion_snapshot.terms_and_conditions}
                  </p>
                </div>

                {view.ineligibility_reason && !view.is_redeemable && (
                  <p className="text-xs font-medium text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#2B1F0A] rounded-[12px] p-3 border border-[#FCD34D]/60">
                    {view.ineligibility_reason}
                  </p>
                )}

                {view.is_redeemable && (
                  <Link to={`/customer/coupons/${view.coupon.id}/claim`} className="block">
                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      leftIcon={<QrCode className="w-4 h-4" />}
                      className="min-h-[46px]"
                    >
                      Generate Redemption QR Code
                    </Button>
                  </Link>
                )}
              </div>
            </Card>

            {/* Transaction History */}
            <Card className="p-6 space-y-3">
              <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Coupon History
              </h2>
              {history.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  No redemption transactions recorded for this coupon yet.
                </p>
              ) : (
                <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                  {history.map((tx) => {
                    const isRev = tx.transaction_type === 'COUPON_REVERSED';
                    return (
                      <div key={tx.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-0.5">
                          <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                            {isRev ? 'Redemption Reversed' : 'Coupon Redeemed'} · {tx.branch_name}
                          </p>
                          <p className="font-mono text-[#64748B] dark:text-[#94ABA0]">
                            {tx.transaction_reference} · {formatManilaDateTime(tx.created_at)}
                          </p>
                          {tx.reversal_reason && (
                            <p className="text-[#991B1B] dark:text-[#FCA5A5]">
                              Reason: {tx.reversal_reason}
                            </p>
                          )}
                        </div>
                        <span
                          className={cn(
                            'font-bold tabular-nums shrink-0',
                            isRev
                              ? 'text-[#DC2626] dark:text-[#F87171]'
                              : 'text-[#087F5B] dark:text-[#34D399]'
                          )}
                        >
                          {tx.discount_amount > 0 ? `-${formatPhp(tx.discount_amount)}` : 'Free Item'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
