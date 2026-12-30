import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin, Store, Tag, Ticket } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import {
  PROMOTION_TYPE_LABELS,
  PromotionStatusBadge,
} from '@/src/components/promotion/PromotionBadges';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDate } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { fetchPublicPromotions } from '@/src/services/promotion/couponService';
import { getPromotionDataMode } from '@/src/services/promotion/promotionStorage';
import type { PublicPromotionView } from '@/src/types/promotion';

const DEFAULT_MUNICIPALITIES = [
  'Boac',
  'Gasan',
  'Buenavista',
  'Mogpog',
  'Santa Cruz',
  'Torrijos',
];

export function CustomerPromotionsPage() {
  const { user } = useAuth();
  const db = useLocalDb();
  const [items, setItems] = useState<PublicPromotionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [municipality, setMunicipality] = useState('all');
  const [category, setCategory] = useState('all');
  const [promoType, setPromoType] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(true);
  const [expiringSoon, setExpiringSoon] = useState(false);

  useDocumentMeta({
    title: 'Active Promotions | SulitNgani',
    description:
      'Discover active digital coupons, discounts, and promotional campaigns from participating local businesses.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchPublicPromotions({
        customerId: user?.id || null,
        municipality,
        category,
        promotionType: promoType,
        availableOnly,
        expiringSoon,
      });
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load promotions.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, municipality, category, promoType, availableOnly, expiringSoon]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const municipalityOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_MUNICIPALITIES);
    for (const biz of db.businesses) {
      if (biz.municipality) set.add(biz.municipality);
    }
    return Array.from(set);
  }, [db.businesses]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const biz of db.businesses) {
      if (biz.category) set.add(biz.category);
    }
    return Array.from(set).sort();
  }, [db.businesses]);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Promotions' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="Promotions & Digital Coupons"
          description={
            getPromotionDataMode() === 'local'
              ? 'Development Mode — Local Data · Claim active offers from participating businesses.'
              : 'Discover and claim active digital coupons from participating businesses.'
          }
          action={
            <Link to="/customer/coupons">
              <Button variant="outline" size="sm" leftIcon={<Ticket className="w-4 h-4" />}>
                My Coupons
              </Button>
            </Link>
          }
        />

        {/* Filters */}
        <div className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <select
            value={municipality}
            onChange={(e) => setMunicipality(e.target.value)}
            aria-label="Filter by municipality"
            className="h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs font-medium"
          >
            <option value="all">All Municipalities</option>
            {municipalityOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by business category"
            className="h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs font-medium"
          >
            <option value="all">All Categories</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={promoType}
            onChange={(e) => setPromoType(e.target.value)}
            aria-label="Filter by promotion type"
            className="h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs font-medium"
          >
            <option value="all">All Offer Types</option>
            {Object.entries(PROMOTION_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer px-1">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="rounded border-[#CBD5E1] text-[#087F5B]"
            />
            <span>Available only</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer px-1">
            <input
              type="checkbox"
              checked={expiringSoon}
              onChange={(e) => setExpiringSoon(e.target.checked)}
              className="rounded border-[#CBD5E1] text-[#087F5B]"
            />
            <span>Expiring in 7 days</span>
          </label>
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={3} />
        ) : error ? (
          <ErrorState
            title="Could not load promotions"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : items.length === 0 ? (
          <CustomerEmptyState
            icon={<Tag className="w-6 h-6" aria-hidden="true" />}
            title="No promotions match your filters."
            description="Wala pang active promotions sa napiling filter. Subukan baguhin ang municipality o offer type."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMunicipality('all');
                  setCategory('all');
                  setPromoType('all');
                  setAvailableOnly(false);
                  setExpiringSoon(false);
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((view) => {
              const { promotion } = view;
              return (
                <article
                  key={promotion.id}
                  className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] overflow-hidden flex flex-col justify-between hover:border-[#087F5B]/50 transition-colors"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <PromotionStatusBadge status={view.effective_status} />
                      <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94ABA0]">
                        {PROMOTION_TYPE_LABELS[promotion.promotion_type]}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] inline-flex items-center gap-1.5 min-w-0">
                        {view.business_logo_url ? (
                          <img
                            src={view.business_logo_url}
                            alt={view.business_name}
                            className="w-5 h-5 rounded-md object-cover border border-[#E2E8E4] dark:border-[#233830] shrink-0"
                          />
                        ) : (
                          <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{view.business_name}</span>
                      </p>
                      <p className="text-xl font-extrabold text-[#064E3B] dark:text-[#6EE7B7] tabular-nums">
                        {view.discount_label}
                      </p>
                      <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] leading-snug">
                        {promotion.title}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0] line-clamp-2">
                        {promotion.description}
                      </p>
                    </div>

                    <div className="space-y-1 text-[11px] text-[#64748B] dark:text-[#94ABA0] pt-1">
                      <p className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {view.business_municipality}
                          {view.eligible_branches.length > 0
                            ? ` · ${view.eligible_branches.length} branch${view.eligible_branches.length === 1 ? '' : 'es'}`
                            : ''}
                        </span>
                      </p>
                      {promotion.ends_at && (
                        <p className="inline-flex items-center gap-1.5 tabular-nums block">
                          <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Ends {formatManilaDate(promotion.ends_at)}</span>
                        </p>
                      )}
                      {view.remaining_quantity !== null && (
                        <p className="font-semibold tabular-nums text-[#B45309] dark:text-[#FBBF24]">
                          {view.remaining_quantity} coupon{view.remaining_quantity === 1 ? '' : 's'} remaining
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                    <Link to={`/customer/promotions/${promotion.id}`} className="block">
                      <Button
                        variant={view.is_claimable ? 'primary' : 'outline'}
                        size="sm"
                        fullWidth
                        rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                        className="min-h-[42px]"
                      >
                        {view.is_claimable ? 'View & Claim Coupon' : 'View Offer Details'}
                      </Button>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
