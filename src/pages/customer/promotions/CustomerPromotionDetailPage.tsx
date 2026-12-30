import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Store,
  Ticket,
} from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  ELIGIBILITY_LABELS,
  PROMOTION_TYPE_LABELS,
  PromotionStatusBadge,
} from '@/src/components/promotion/PromotionBadges';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import {
  claimDigitalCoupon,
  fetchPublicPromotions,
} from '@/src/services/promotion/couponService';
import type { PublicPromotionView } from '@/src/types/promotion';

export function CustomerPromotionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [view, setView] = useState<PublicPromotionView | null>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: view ? `${view.promotion.title} | SulitNgani` : 'Promotion Details | SulitNgani',
    description: 'View digital coupon terms, eligible branches, and claim availability.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchPublicPromotions({ customerId: user?.id || null });
      const found = list.find((item) => item.promotion.id === id) || null;
      setView(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load promotion.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const handleClaim = async () => {
    if (!user?.id || !view) return;
    setClaiming(true);
    setError(null);
    try {
      const coupon = await claimDigitalCoupon({
        customerId: user.id,
        promotionId: view.promotion.id,
      });
      showToast({
        type: 'success',
        title: 'Coupon claimed!',
        description: `${coupon.coupon_code} added to your Coupon Wallet.`,
      });
      navigate(`/customer/coupons/${coupon.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not claim coupon.';
      setError(msg);
      showToast({ type: 'error', title: 'Claim failed', description: msg });
    } finally {
      setClaiming(false);
    }
  };

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Promotions', to: '/customer/promotions' },
        { label: view?.promotion.title || 'Detail' },
      ]}
    >
      <div className="space-y-6 max-w-3xl">
        <Link
          to="/customer/promotions"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Promotions
        </Link>

        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Loading offer..." />
          </div>
        ) : !view ? (
          <EmptyState
            icon={<Ticket className="w-6 h-6" aria-hidden="true" />}
            title="Promotion unavailable"
            description="This promotion may have expired, been archived, or does not exist."
            action={
              <Link to="/customer/promotions">
                <Button variant="outline" size="sm">
                  Browse Active Promotions
                </Button>
              </Link>
            }
          />
        ) : (
          <Card className="p-0 overflow-hidden">
            <div className="bg-gradient-to-br from-[#064E3B] to-[#087F5B] text-white p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D1FAE5]">
                  {view.business_logo_url ? (
                    <img
                      src={view.business_logo_url}
                      alt={view.business_name}
                      className="w-6 h-6 rounded-md object-cover bg-white shrink-0"
                    />
                  ) : (
                    <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{view.business_name}</span>
                </div>
                <PromotionStatusBadge status={view.effective_status} />
              </div>
              <p className="text-3xl font-extrabold tracking-tight tabular-nums">
                {view.discount_label}
              </p>
              <h1 className="text-xl font-bold leading-snug">{view.promotion.title}</h1>
              <p className="text-xs text-[#D1FAE5]">
                {PROMOTION_TYPE_LABELS[view.promotion.promotion_type]} ·{' '}
                {ELIGIBILITY_LABELS[view.promotion.customer_eligibility]}
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-5">
              <p className="text-sm text-[#334155] dark:text-[#C5D4CE] leading-relaxed">
                {view.promotion.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3 space-y-1">
                  <p className="text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Validity Period
                  </p>
                  <p className="font-semibold tabular-nums">
                    {view.promotion.ends_at
                      ? `Valid until ${formatManilaDateTime(view.promotion.ends_at)}`
                      : 'Open-ended while active'}
                  </p>
                </div>
                <div className="rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] p-3 space-y-1">
                  <p className="text-[#64748B] dark:text-[#94ABA0]">Availability</p>
                  <p className="font-semibold tabular-nums">
                    {view.remaining_quantity !== null
                      ? `${view.remaining_quantity} remaining`
                      : 'Unlimited claims'}
                    {' · '}Limit {view.promotion.usage_limits.per_customer_limit} per customer
                  </p>
                </div>
              </div>

              {view.eligible_branches.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94ABA0]">
                    Participating Branches
                  </h2>
                  <ul className="space-y-1.5 text-xs">
                    {view.eligible_branches.map((br) => (
                      <li key={br.id} className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#087F5B] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          <strong>{br.branch_name}</strong> — {br.address}, {br.municipality}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-[14px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-4 space-y-1 text-xs">
                <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Terms &amp; Conditions
                </p>
                <p className="text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                  {view.promotion.terms_and_conditions}
                </p>
              </div>

              {error && <ErrorState title="Could not claim coupon" description={error} />}

              {!view.is_claimable && view.claim_block_reason && (
                <p className="text-xs font-semibold text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#2B1F0A] border border-[#FCD34D]/60 rounded-[12px] p-3">
                  {view.claim_block_reason}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button
                  variant="primary"
                  size="md"
                  loading={claiming}
                  disabled={!view.is_claimable || claiming}
                  leftIcon={<Ticket className="w-4 h-4" />}
                  onClick={() => void handleClaim()}
                  className="min-h-[46px] flex-1"
                >
                  {view.is_claimable ? 'Claim Digital Coupon' : 'Unavailable to Claim'}
                </Button>
                <Link to="/customer/coupons">
                  <Button variant="outline" size="md" className="min-h-[46px] w-full sm:w-auto">
                    Go to My Coupons
                  </Button>
                </Link>
              </div>
            </div>
          </Card>
        )}
      </div>
    </CustomerLayout>
  );
}
