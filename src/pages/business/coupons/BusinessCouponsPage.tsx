import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, QrCode, Ticket } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { PromotionPermissionGuard } from '@/src/components/promotion/PromotionPermissionGuard';
import { CouponStatusBadge } from '@/src/components/promotion/PromotionBadges';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { fetchBusinessCoupons } from '@/src/services/promotion/couponService';
import { formatDiscountLabel } from '@/src/services/promotion/discountCalculator';
import type { CustomerCoupon } from '@/src/types/promotion';

export function BusinessCouponsPage() {
  const { id } = useParams<{ id: string }>();
  const { user, business } = useAuth();
  const [coupons, setCoupons] = useState<CustomerCoupon[]>([]);
  const [loading, setLoading] = useState(true);

  useDocumentMeta({
    title: 'Digital Coupons | SulitNgani',
    description: 'View issued customer coupons and redemption status.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user || !business) return;
    setLoading(true);
    try {
      setCoupons(await fetchBusinessCoupons({ actorId: user.id, businessId: business.id }));
    } finally {
      setLoading(false);
    }
  }, [user, business]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = id ? coupons.find((c) => c.id === id) : null;

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Promotions', to: '/business/promotions' },
        { label: selected ? selected.coupon_code : 'Digital Coupons' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title={selected ? `Coupon ${selected.coupon_code}` : 'Digital Coupons'}
          description="Track issued customer coupons and immutable promotion snapshots."
          action={
            <div className="flex flex-wrap gap-2">
              {selected && (
                <Link to="/business/coupons">
                  <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                    All Coupons
                  </Button>
                </Link>
              )}
              <Link to="/business/coupons/redeem">
                <Button variant="outline" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                  Redeem Coupon
                </Button>
              </Link>
              <Link to="/business/coupons/create">
                <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                  Create Coupon Offer
                </Button>
              </Link>
            </div>
          }
        />

        <PromotionPermissionGuard requiredPermissions={['coupons.view', 'promotions.view']}>
          {loading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">Loading coupons...</div>
          ) : selected ? (
            <div className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4 max-w-2xl">
              <div className="flex items-center justify-between gap-2">
                <CouponStatusBadge status={selected.status} />
                <span className="font-mono text-xs font-bold">{selected.coupon_code}</span>
              </div>
              <h2 className="text-xl font-extrabold">{selected.promotion_snapshot.title}</h2>
              <p className="text-sm font-bold text-[#087F5B] dark:text-[#34D399]">
                {formatDiscountLabel(selected.promotion_snapshot.promotion_type, selected.promotion_snapshot.discount_config)}
              </p>
              <div className="text-xs text-[#64748B] space-y-1">
                <p><strong>Source:</strong> {selected.source}</p>
                <p><strong>Claimed:</strong> {formatManilaDateTime(selected.claimed_at)}</p>
                {selected.expires_at && <p><strong>Expires:</strong> {formatManilaDateTime(selected.expires_at)}</p>}
                {selected.redeemed_at && <p><strong>Redeemed:</strong> {formatManilaDateTime(selected.redeemed_at)}</p>}
                {selected.latest_redemption_ref && <p><strong>Reference:</strong> <span className="font-mono">{selected.latest_redemption_ref}</span></p>}
                <p><strong>Terms:</strong> {selected.promotion_snapshot.terms_and_conditions}</p>
              </div>
            </div>
          ) : coupons.length === 0 ? (
            <EmptyState
              icon={<Ticket className="w-6 h-6" aria-hidden="true" />}
              title="No coupons claimed yet"
              description="Publish a promotion campaign so customers can claim digital coupons into their wallet."
            />
          ) : (
            <div className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Offer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Claimed</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                  {coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono font-bold">{c.coupon_code}</td>
                      <td className="px-4 py-3 font-semibold">{c.promotion_snapshot.title}</td>
                      <td className="px-4 py-3"><CouponStatusBadge status={c.status} /></td>
                      <td className="px-4 py-3 capitalize">{c.source}</td>
                      <td className="px-4 py-3 tabular-nums">{formatManilaDateTime(c.claimed_at)}</td>
                      <td className="px-4 py-3">
                        <Link to={`/business/coupons/${c.id}`} className="text-[#087F5B] font-semibold hover:underline">
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PromotionPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
