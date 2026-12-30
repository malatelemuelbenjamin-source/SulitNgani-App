import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Ticket } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { CouponTicketCard } from '@/src/components/promotion/CouponTicketCard';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { fetchCustomerCoupons } from '@/src/services/promotion/couponService';
import { getPromotionDataMode } from '@/src/services/promotion/promotionStorage';
import { cn } from '@/src/lib/utilities/helpers';
import type { CustomerCouponView } from '@/src/types/promotion';

type CouponTab = 'available' | 'redeemed' | 'expired' | 'cancelled';

const TABS: { key: CouponTab; label: string }[] = [
  { key: 'available', label: 'Available' },
  { key: 'redeemed', label: 'Redeemed' },
  { key: 'expired', label: 'Expired' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function CustomerCouponsPage() {
  const { user } = useAuth();
  const db = useLocalDb();
  const [coupons, setCoupons] = useState<CustomerCouponView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<CouponTab>('available');

  useDocumentMeta({
    title: 'My Coupons | SulitNgani',
    description: 'Store, view, and redeem your claimed digital coupons with single-use QR codes.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCustomerCoupons(user.id);
      setCoupons(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your coupons.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const counts = useMemo(
    () => ({
      available: coupons.filter(
        (c) => c.effective_status === 'CLAIMED' || c.effective_status === 'AVAILABLE'
      ).length,
      redeemed: coupons.filter((c) => c.effective_status === 'REDEEMED').length,
      expired: coupons.filter((c) => c.effective_status === 'EXPIRED').length,
      cancelled: coupons.filter((c) => c.effective_status === 'CANCELLED').length,
    }),
    [coupons]
  );

  const filtered = useMemo(() => {
    switch (tab) {
      case 'available':
        return coupons.filter(
          (c) => c.effective_status === 'CLAIMED' || c.effective_status === 'AVAILABLE'
        );
      case 'redeemed':
        return coupons.filter((c) => c.effective_status === 'REDEEMED');
      case 'expired':
        return coupons.filter((c) => c.effective_status === 'EXPIRED');
      case 'cancelled':
        return coupons.filter((c) => c.effective_status === 'CANCELLED');
    }
  }, [coupons, tab]);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'My Coupons' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="My Coupon Wallet"
          description={
            getPromotionDataMode() === 'local'
              ? 'Development Mode — Local Data · Present a single-use QR code at participating branches.'
              : 'View your claimed digital coupons and generate single-use QR codes to redeem them.'
          }
          action={
            <Link to="/customer/promotions">
              <Button variant="primary" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                Discover Promotions
              </Button>
            </Link>
          }
        />

        <div
          role="tablist"
          aria-label="Filter coupons by status"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={cn(
                  'shrink-0 px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer min-h-[40px] inline-flex items-center gap-1.5',
                  active
                    ? 'bg-[#087F5B] text-white'
                    : 'bg-white dark:bg-[#111E19] border border-[#E2E8E4] dark:border-[#233830] text-[#475569] dark:text-[#A9BCB3] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]'
                )}
              >
                <span>{t.label}</span>
                <span
                  className={cn(
                    'tabular-nums text-[11px] font-bold',
                    active ? 'text-[#D1FAE5]' : 'text-[#64748B] dark:text-[#8BA399]'
                  )}
                >
                  {counts[t.key]}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={3} />
        ) : error ? (
          <ErrorState
            title="Could not load coupons"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <CustomerEmptyState
            icon={<Ticket className="w-6 h-6" aria-hidden="true" />}
            title={
              coupons.length === 0
                ? 'No digital coupons yet.'
                : `No ${tab} coupons.`
            }
            description={
              coupons.length === 0
                ? 'Wala ka pang digital coupons. Tuklasin ang mga available na promotions sa SulitNgani!'
                : 'Try switching tabs to see your other coupons.'
            }
            action={
              <Link to="/customer/promotions">
                <Button variant="primary" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                  Explore Promotions
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((view) => (
              <CouponTicketCard key={view.coupon.id} view={view} />
            ))}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
