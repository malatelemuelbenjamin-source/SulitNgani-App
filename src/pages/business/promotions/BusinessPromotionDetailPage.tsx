import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Edit3,
  PauseCircle,
  PlayCircle,
  Rocket,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { PromotionPermissionGuard } from '@/src/components/promotion/PromotionPermissionGuard';
import {
  ELIGIBILITY_LABELS,
  PROMOTION_TYPE_LABELS,
  PromotionStatusBadge,
} from '@/src/components/promotion/PromotionBadges';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  fetchBusinessPromotionById,
  publishPromotion,
  transitionPromotionStatus,
} from '@/src/services/promotion/promotionService';
import { fetchBusinessCouponRedemptions } from '@/src/services/promotion/couponService';
import { formatDiscountLabel, formatPhp } from '@/src/services/promotion/discountCalculator';
import type {
  CouponRedemptionTransaction,
  PromotionalCampaign,
  PromotionalCampaignVersion,
} from '@/src/types/promotion';

export function BusinessPromotionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, business } = useAuth();
  const { showToast } = useToast();

  const [promo, setPromo] = useState<PromotionalCampaign | null>(null);
  const [versions, setVersions] = useState<PromotionalCampaignVersion[]>([]);
  const [usage, setUsage] = useState<CouponRedemptionTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Promotion Details | SulitNgani',
    description: 'Manage promotion lifecycle, version snapshots, and coupon usage.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user || !business || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, txs] = await Promise.all([
        fetchBusinessPromotionById({ actorId: user.id, businessId: business.id, promotionId: id }),
        fetchBusinessCouponRedemptions({ actorId: user.id, businessId: business.id, promotionId: id }),
      ]);
      if (!detail) {
        setError('Promotion not found.');
        return;
      }
      setPromo(detail.promotion);
      setVersions(detail.versions);
      setUsage(txs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load promotion.');
    } finally {
      setLoading(false);
    }
  }, [user, business, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePublish = async () => {
    if (!user || !business || !promo) return;
    setBusy(true);
    try {
      const next = await publishPromotion({
        actorId: user.id,
        businessId: business.id,
        promotionId: promo.id,
      });
      setPromo(next);
      showToast({ type: 'success', title: 'Promotion published', description: next.title });
      void load();
    } catch (err) {
      showToast({ type: 'error', title: 'Publish failed', description: err instanceof Error ? err.message : 'Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (nextStatus: 'PAUSED' | 'ACTIVE' | 'ARCHIVED') => {
    if (!user || !business || !promo) return;
    setBusy(true);
    try {
      const next = await transitionPromotionStatus({
        actorId: user.id,
        businessId: business.id,
        promotionId: promo.id,
        nextStatus,
      });
      setPromo(next);
      showToast({ type: 'success', title: `Status updated to ${nextStatus}`, description: next.title });
      void load();
    } catch (err) {
      showToast({ type: 'error', title: 'Action failed', description: err instanceof Error ? err.message : 'Try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Promotions', to: '/business/promotions' },
        { label: promo?.title || 'Details' },
      ]}
    >
      <div className="space-y-6 max-w-5xl">
        <PageHeader
          title={promo?.title || 'Promotion Details'}
          description={promo ? `${PROMOTION_TYPE_LABELS[promo.promotion_type]} · ${formatDiscountLabel(promo.promotion_type, promo.discount_config)}` : ''}
          action={
            <Link to="/business/promotions">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Back to Promotions
              </Button>
            </Link>
          }
        />

        <PromotionPermissionGuard requiredPermissions={['promotions.view']}>
          {loading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">Loading...</div>
          ) : error || !promo ? (
            <ErrorState title="Could not load promotion" description={error || 'Not found.'} />
          ) : (
            <div className="space-y-6">
              <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <PromotionStatusBadge status={promo.status} />
                    <span className="text-xs font-semibold text-[#64748B] dark:text-[#94ABA0]">
                      Version {promo.current_version_number}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {promo.status !== 'ARCHIVED' && (
                      <Link to={`/business/promotions/${promo.id}/edit`}>
                        <Button variant="outline" size="sm" leftIcon={<Edit3 className="w-4 h-4" />}>
                          Edit
                        </Button>
                      </Link>
                    )}
                    {promo.status === 'DRAFT' && (
                      <Button variant="primary" size="sm" loading={busy} onClick={() => void handlePublish()} leftIcon={<Rocket className="w-4 h-4" />}>
                        Publish
                      </Button>
                    )}
                    {promo.status === 'ACTIVE' && (
                      <Button variant="outline" size="sm" loading={busy} onClick={() => void handleTransition('PAUSED')} leftIcon={<PauseCircle className="w-4 h-4" />}>
                        Pause
                      </Button>
                    )}
                    {promo.status === 'PAUSED' && (
                      <Button variant="primary" size="sm" loading={busy} onClick={() => void handleTransition('ACTIVE')} leftIcon={<PlayCircle className="w-4 h-4" />}>
                        Resume
                      </Button>
                    )}
                    {promo.status !== 'ARCHIVED' && (
                      <Button variant="ghost" size="sm" loading={busy} onClick={() => void handleTransition('ARCHIVED')} leftIcon={<Archive className="w-4 h-4" />}>
                        Archive
                      </Button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">{promo.description}</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                  <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3">
                    <p className="text-[#64748B]">Claimed</p>
                    <p className="text-lg font-extrabold">{promo.claimed_count}{promo.usage_limits.total_quantity !== null ? ` / ${promo.usage_limits.total_quantity}` : ''}</p>
                  </div>
                  <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3">
                    <p className="text-[#64748B]">Redeemed</p>
                    <p className="text-lg font-extrabold text-[#087F5B] dark:text-[#34D399]">{promo.redeemed_count}</p>
                  </div>
                  <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3">
                    <p className="text-[#64748B]">Per Customer</p>
                    <p className="text-lg font-extrabold">{promo.usage_limits.per_customer_limit}</p>
                  </div>
                  <div className="rounded-[12px] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3">
                    <p className="text-[#64748B]">Eligibility</p>
                    <p className="font-semibold mt-1">{ELIGIBILITY_LABELS[promo.customer_eligibility]}</p>
                  </div>
                </div>

                <div className="text-xs text-[#64748B] dark:text-[#94ABA0] space-y-1">
                  <p><strong>Terms:</strong> {promo.terms_and_conditions}</p>
                  <p><strong>Paused policy:</strong> {promo.paused_coupon_policy === 'honor_claimed' ? 'Honor already-claimed coupons' : 'Hold redemptions until resumed'}</p>
                  {promo.starts_at && <p><strong>Starts:</strong> {formatManilaDateTime(promo.starts_at)}</p>}
                  {promo.ends_at && <p><strong>Ends:</strong> {formatManilaDateTime(promo.ends_at)}</p>}
                </div>
              </section>

              {/* Usage Ledger */}
              <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Coupon Usage &amp; Redemption Ledger ({usage.length})
                </h2>
                {usage.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">No coupon redemptions recorded yet for this promotion.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[#64748B] border-b border-[#E2E8E4] dark:border-[#233830]">
                        <tr>
                          <th className="py-2 pr-3">Reference</th>
                          <th className="py-2 pr-3">Customer</th>
                          <th className="py-2 pr-3">Branch</th>
                          <th className="py-2 pr-3">Discount</th>
                          <th className="py-2 pr-3">Type</th>
                          <th className="py-2">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                        {usage.map((t) => (
                          <tr key={t.id}>
                            <td className="py-2.5 pr-3 font-mono font-bold">
                              <Link to={`/business/coupons/redemptions/${t.id}`} className="text-[#087F5B] hover:underline">
                                {t.transaction_reference}
                              </Link>
                            </td>
                            <td className="py-2.5 pr-3">{t.customer_display_name}</td>
                            <td className="py-2.5 pr-3">{t.branch_name}</td>
                            <td className="py-2.5 pr-3 tabular-nums">{t.discount_amount > 0 ? formatPhp(t.discount_amount) : 'Free Item'}</td>
                            <td className="py-2.5 pr-3">{t.transaction_type}</td>
                            <td className="py-2.5 tabular-nums">{formatManilaDateTime(t.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Immutable Versions */}
              <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-3">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Published Snapshot History ({versions.length})
                </h2>
                {versions.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Publish this draft to create the first immutable version snapshot.</p>
                ) : (
                  <ul className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-xs">
                    {versions.map((v) => (
                      <li key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                        <span><strong>Version {v.version_number}</strong> — {v.snapshot.title}</span>
                        <span className="text-[#64748B] tabular-nums">{formatManilaDateTime(v.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </PromotionPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
