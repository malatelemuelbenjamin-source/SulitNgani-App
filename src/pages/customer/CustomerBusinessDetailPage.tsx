import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CreditCard, MapPin, Phone, Store } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { LoyaltyCardPreview } from '@/src/components/loyalty/LoyaltyCardPreview';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { sanitizeImageUrl } from '@/src/lib/utilities/helpers';
import { subscribeLocalDb } from '@/src/services/localDb';
import {
  fetchPublicCampaigns,
  fetchPublicEligibleBusinesses,
  getPublicBusinessByIdSync,
  listPublicCampaignsSync,
} from '@/src/services/customer/customerDiscoveryService';
import { getCustomerDataMode } from '@/src/services/customer/customerStorage';
import {
  fetchCustomerWalletCards,
  listCustomerWalletCardsSync,
} from '@/src/services/customer/customerWalletService';
import { formatManilaDateRange } from '@/src/services/loyalty/loyaltyValidationService';
import type { PublicBusinessSummary, PublicCampaignSummary } from '@/src/types/customer';

export function CustomerBusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const dataMode = getCustomerDataMode();

  const [business, setBusiness] = useState<PublicBusinessSummary | null>(null);
  const [campaigns, setCampaigns] = useState<PublicCampaignSummary[]>([]);
  const [enrolledMap, setEnrolledMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) {
      setBusiness(null);
      setCampaigns([]);
      setLoading(false);
      return;
    }

    setError(null);
    if (dataMode === 'local') {
      try {
        const biz = getPublicBusinessByIdSync(id);
        setBusiness(biz);
        setCampaigns(biz ? listPublicCampaignsSync({ businessId: biz.id }) : []);
        const map = new Map<string, string>();
        if (user?.id) {
          for (const w of listCustomerWalletCardsSync(user.id)) {
            map.set(w.wallet_card.campaign_id, w.wallet_card.id);
          }
        }
        setEnrolledMap(map);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load business details.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const [businesses, camps, wallets] = await Promise.all([
        fetchPublicEligibleBusinesses(),
        fetchPublicCampaigns({ businessId: id }),
        user?.id ? fetchCustomerWalletCards(user.id) : Promise.resolve([]),
      ]);
      setBusiness(businesses.find((b) => b.id === id) || null);
      setCampaigns(camps.filter((c) => c.effective_status === 'published'));
      const map = new Map<string, string>();
      for (const w of wallets) {
        map.set(w.wallet_card.campaign_id, w.wallet_card.id);
      }
      setEnrolledMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load business details.');
    } finally {
      setLoading(false);
    }
  }, [id, user?.id, dataMode]);

  useEffect(() => {
    void loadData();
    if (dataMode === 'local') {
      return subscribeLocalDb(() => {
        void loadData();
      });
    }
    return undefined;
  }, [loadData, dataMode]);

  const safeLogo = sanitizeImageUrl(business?.logo_url);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Explore', to: '/customer/explore' },
        { label: business?.business_name || 'Business' },
      ]}
    >
      <div className="space-y-8">
        <div>
          <Link
            to="/customer/explore"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] transition-colors min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Explore</span>
          </Link>
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Could not load business"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void loadData()}>
                Retry
              </Button>
            }
          />
        ) : !business ? (
          <CustomerEmptyState
            icon={<Store className="w-6 h-6" aria-hidden="true" />}
            title="Business unavailable"
            description="This business may be inactive, under review, or no longer has published loyalty campaigns."
            action={
              <Link to="/customer/explore">
                <Button variant="primary">Explore Participating Businesses</Button>
              </Link>
            }
          />
        ) : (
          <>
            <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-start gap-5">
                {safeLogo ? (
                  <img
                    src={safeLogo}
                    alt={`${business.business_name} logo`}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] object-cover border border-[#E2E8E4] dark:border-[#233830] shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[18px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#064E3B] dark:text-[#A7F3D0] flex items-center justify-center shrink-0">
                    <Store className="w-8 h-8" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                    <span>{business.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {business.municipality}, {business.province}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                    {business.business_name}
                  </h1>
                  {business.description && (
                    <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed max-w-2xl">
                      {business.description}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                    Published Loyalty Cards
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0] mt-0.5 tabular-nums">
                    {campaigns.length} active campaign{campaigns.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              {campaigns.length === 0 ? (
                <CustomerEmptyState
                  icon={<CreditCard className="w-6 h-6" aria-hidden="true" />}
                  title="No loyalty cards available yet."
                  description="This business does not currently have any published loyalty cards open for enrollment."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {campaigns.map((camp) => {
                    const walletCardId = enrolledMap.get(camp.id);
                    const targetHref = walletCardId
                      ? `/customer/wallet/${walletCardId}`
                      : `/customer/loyalty-cards/${camp.id}`;

                    return (
                      <Link
                        key={camp.id}
                        to={targetHref}
                        className="group block rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 space-y-4 hover:border-[#087F5B]/50 dark:hover:border-[#34D399]/50 transition-colors"
                      >
                        <LoyaltyCardPreview
                          businessName={camp.business_name}
                          businessLogoUrl={camp.business_logo_url}
                          campaignName={camp.name}
                          design={camp.design_config}
                          stamp={camp.stamp_config}
                          reward={camp.reward_config}
                          startsAt={camp.starts_at}
                          endsAt={camp.ends_at}
                          noExpiration={camp.no_expiration}
                          collectedStampsOverride={0}
                          showModeControls={false}
                          compact
                        />

                        <div className="space-y-2 px-0.5">
                          <div className="flex items-center justify-between gap-3 text-xs text-[#64748B] dark:text-[#94ABA0]">
                            <span>
                              {formatManilaDateRange(
                                camp.starts_at,
                                camp.ends_at,
                                camp.no_expiration
                              )}
                            </span>
                            <span className="font-semibold text-[#087F5B] dark:text-[#34D399] inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
                              {walletCardId ? 'In Your Wallet' : 'View Details'}
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            {business.branches.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Active Branches
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {business.branches.map((branch) => (
                    <div
                      key={branch.id}
                      className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-5 space-y-2"
                    >
                      <h3 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                        {branch.branch_name}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0] inline-flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          {branch.address ? `${branch.address}, ` : ''}
                          {branch.municipality}, {branch.province}
                        </span>
                      </p>
                      {branch.phone && (
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{branch.phone}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
