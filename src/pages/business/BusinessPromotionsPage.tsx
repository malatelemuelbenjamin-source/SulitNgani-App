import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Gift,
  History,
  Plus,
  QrCode,
  Tag,
  Ticket,
  Users,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { PromotionPermissionGuard } from '@/src/components/promotion/PromotionPermissionGuard';
import {
  PROMOTION_TYPE_LABELS,
  PromotionStatusBadge,
} from '@/src/components/promotion/PromotionBadges';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDate } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import {
  fetchBusinessPromotionMetrics,
  fetchBusinessPromotions,
} from '@/src/services/promotion/promotionService';
import {
  formatDiscountLabel,
  formatPhp,
} from '@/src/services/promotion/discountCalculator';
import { getPromotionDataMode } from '@/src/services/promotion/promotionStorage';
import type {
  BusinessPromotionMetrics,
  PromotionalCampaign,
  PromotionStatus,
} from '@/src/types/promotion';

export function BusinessPromotionsPage() {
  const { user, business } = useAuth();
  const { selectedBranchId, authorizedBranches } = useBranchContext();
  const db = useLocalDb();
  const isLocal = getPromotionDataMode() === 'local';

  const [promotions, setPromotions] = useState<PromotionalCampaign[]>([]);
  const [metrics, setMetrics] = useState<BusinessPromotionMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | PromotionStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  useDocumentMeta({
    title: 'Promotions & Coupons | SulitNgani',
    description: 'Manage promotional campaigns, digital coupons, and discount tracking.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user || !business) return;
    setLoading(true);
    setError(null);
    try {
      const [list, stats] = await Promise.all([
        fetchBusinessPromotions({ actorId: user.id, businessId: business.id }),
        fetchBusinessPromotionMetrics({
          actorId: user.id,
          businessId: business.id,
          branchId: selectedBranchId,
        }),
      ]);
      setPromotions(list);
      setMetrics(stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load promotions.');
    } finally {
      setLoading(false);
    }
  }, [user, business, selectedBranchId]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promotions.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && p.promotion_type !== typeFilter) return false;
      if (
        selectedBranchId &&
        selectedBranchId !== 'all' &&
        !p.eligible_branch_ids.includes(selectedBranchId)
      ) {
        return false;
      }
      if (q && !p.title.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [promotions, statusFilter, typeFilter, selectedBranchId, search]);

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Promotions & Coupons' },
      ]}
    >
      <div className="space-y-6">
        <PageHeader
          title="Promotions & Coupons"
          description={
            isLocal
              ? 'Development Mode — Local Data · Launch discount campaigns, coupons, and referral offers.'
              : 'Launch discount campaigns, manage digital coupons, and monitor verified usage.'
          }
          action={
            <div className="flex flex-wrap gap-2">
              <Link to="/business/coupons/redeem">
                <Button variant="outline" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                  Redeem Coupon
                </Button>
              </Link>
              <Link to="/business/promotions/create">
                <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                  Create Promotion
                </Button>
              </Link>
            </div>
          }
        />

        <PromotionPermissionGuard requiredPermissions={['promotions.view', 'coupons.view']}>
          {/* Real KPI Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            {[
              { label: 'Active Promos', value: metrics?.active_promotions ?? 0, icon: Tag, tone: 'text-[#087F5B] dark:text-[#34D399]' },
              { label: 'Scheduled', value: metrics?.scheduled_promotions ?? 0, icon: Tag, tone: 'text-[#1D4ED8] dark:text-[#93C5FD]' },
              { label: 'Expired', value: metrics?.expired_promotions ?? 0, icon: Tag, tone: 'text-[#64748B] dark:text-[#94ABA0]' },
              { label: 'Coupons Claimed', value: metrics?.total_coupons_claimed ?? 0, icon: Ticket, tone: 'text-[#B45309] dark:text-[#FBBF24]' },
              { label: 'Coupons Redeemed', value: metrics?.total_coupons_redeemed ?? 0, icon: CheckCircle2, tone: 'text-[#087F5B] dark:text-[#34D399]' },
              {
                label: 'Remaining Inventory',
                value: metrics?.remaining_inventory === null || metrics?.remaining_inventory === undefined ? 'Unlimited' : metrics.remaining_inventory,
                icon: Ticket,
                tone: 'text-[#14251F] dark:text-[#EDF4F0]',
              },
              {
                label: 'Discounts Recorded',
                value: formatPhp(metrics?.total_discounts_recorded ?? 0),
                icon: Gift,
                tone: 'text-[#064E3B] dark:text-[#A7F3D0]',
              },
              { label: 'Successful Referrals', value: metrics?.successful_referrals ?? 0, icon: Users, tone: 'text-[#087F5B] dark:text-[#34D399]' },
              { label: 'Referral Rewards', value: metrics?.referral_rewards_issued ?? 0, icon: Gift, tone: 'text-[#B45309] dark:text-[#FBBF24]' },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B] dark:text-[#94ABA0]">
                    <span className="truncate">{stat.label}</span>
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </div>
                  <p className={`text-xl font-extrabold tabular-nums ${stat.tone}`}>{stat.value}</p>
                </div>
              );
            })}
          </div>

          {/* Quick Links */}
          <div className="flex flex-wrap gap-2">
            <Link to="/business/coupons">
              <Button variant="outline" size="sm" leftIcon={<Ticket className="w-4 h-4" />}>
                All Issued Coupons
              </Button>
            </Link>
            <Link to="/business/coupons/redemptions">
              <Button variant="outline" size="sm" leftIcon={<History className="w-4 h-4" />}>
                Redemption Ledger
              </Button>
            </Link>
            <Link to="/business/referrals">
              <Button variant="outline" size="sm" leftIcon={<Users className="w-4 h-4" />}>
                Referral Campaigns
              </Button>
            </Link>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-[16px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search promotions..."
              className="h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | PromotionStatus)}
              className="h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="EXPIRED">Expired</option>
              <option value="SOLD_OUT">Sold Out</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
            >
              <option value="ALL">All Promotion Types</option>
              {Object.entries(PROMOTION_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {error ? (
            <ErrorState title="Unable to load promotions" description={error} />
          ) : loading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">Loading promotions...</div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<Tag className="w-6 h-6" aria-hidden="true" />}
              title="No promotional campaigns yet"
              description="Create your first percentage discount, fixed offer, free item, or BOGO coupon to attract local customers."
              action={
                <Link to="/business/promotions/create">
                  <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />}>
                    Create Promotion
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((promo) => {
                const branchCount = promo.eligible_branch_ids.filter((id) =>
                  authorizedBranches.some((b) => b.id === id)
                ).length;
                return (
                  <article
                    key={promo.id}
                    className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] overflow-hidden flex flex-col justify-between"
                  >
                    {promo.image_url && (
                      <img
                        src={promo.image_url}
                        alt={promo.title}
                        className="w-full h-36 object-cover border-b border-[#E2E8E4] dark:border-[#233830]"
                      />
                    )}
                    <div className="p-5 space-y-3 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <PromotionStatusBadge status={promo.status} />
                        <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94ABA0]">
                          v{promo.current_version_number}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#087F5B] dark:text-[#34D399]">
                          {formatDiscountLabel(promo.promotion_type, promo.discount_config)}
                        </p>
                        <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] line-clamp-1">
                          {promo.title}
                        </h3>
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0] line-clamp-2">
                          {promo.description || PROMOTION_TYPE_LABELS[promo.promotion_type]}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                        <div>Claimed: <strong className="text-[#14251F] dark:text-[#EDF4F0]">{promo.claimed_count}</strong>{promo.usage_limits.total_quantity !== null ? `/${promo.usage_limits.total_quantity}` : ''}</div>
                        <div>Redeemed: <strong className="text-[#087F5B] dark:text-[#34D399]">{promo.redeemed_count}</strong></div>
                        <div>Branches: <strong className="text-[#14251F] dark:text-[#EDF4F0]">{branchCount || promo.eligible_branch_ids.length}</strong></div>
                        <div>{promo.ends_at ? `Ends ${formatManilaDate(promo.ends_at)}` : 'No expiry'}</div>
                      </div>
                    </div>
                    <div className="px-5 py-3 border-t border-[#EEF2EF] dark:border-[#1E312A] flex items-center gap-2">
                      <Link to={`/business/promotions/${promo.id}`} className="flex-1">
                        <Button variant="outline" size="sm" fullWidth>
                          Manage
                        </Button>
                      </Link>
                      <Link to={`/business/promotions/${promo.id}/usage`}>
                        <Button variant="ghost" size="sm">
                          Usage
                        </Button>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </PromotionPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
