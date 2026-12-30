import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Store, Wallet } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CustomerBusinessCard } from '@/src/components/customer/CustomerBusinessCard';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { LoyaltyCardPreview } from '@/src/components/loyalty/LoyaltyCardPreview';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import { BUSINESS_CATEGORIES } from '@/src/config/constants';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  fetchPublicCampaigns,
  fetchPublicEligibleBusinesses,
} from '@/src/services/customer/customerDiscoveryService';
import {
  fetchAvailableMunicipalities,
  getAvailableMunicipalitiesSync,
  type MunicipalityOption,
} from '@/src/services/customer/customerProfileService';
import { subscribeLocalDb } from '@/src/services/localDb';
import { getCustomerDataMode } from '@/src/services/customer/customerStorage';
import type { PublicBusinessSummary, PublicCampaignSummary } from '@/src/types/customer';

export function CustomerExplorePage() {
  const [businesses, setBusinesses] = useState<PublicBusinessSummary[]>([]);
  const [campaigns, setCampaigns] = useState<PublicCampaignSummary[]>([]);
  const [municipalities, setMunicipalities] = useState<MunicipalityOption[]>(() =>
    getAvailableMunicipalitiesSync()
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [municipalityFilter, setMunicipalityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useDocumentMeta({
    title: 'Explore Businesses | SulitNgani',
    description: 'Discover participating businesses and published digital loyalty cards.',
    noIndex: true,
  });

  const load = async () => {
    setError(null);
    setLoading(true);
    try {
      const [b, c, m] = await Promise.all([
        fetchPublicEligibleBusinesses(),
        fetchPublicCampaigns(),
        fetchAvailableMunicipalities().catch(() => getAvailableMunicipalitiesSync()),
      ]);
      setBusinesses(b);
      setCampaigns(c);
      if (m.length > 0) setMunicipalities(m);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load participating businesses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    if (getCustomerDataMode() === 'local') {
      return subscribeLocalDb(() => {
        void load();
      });
    }
    return undefined;
  }, []);

  const filteredBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return businesses.filter((b) => {
      if (municipalityFilter !== 'all' && b.municipality !== municipalityFilter) return false;
      if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
      if (q) {
        const hay = `${b.business_name} ${b.category} ${b.municipality} ${b.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [businesses, municipalityFilter, categoryFilter, search]);

  const filteredCampaigns = useMemo(() => {
    const ids = new Set(filteredBusinesses.map((b) => b.id));
    return campaigns.filter((c) => ids.has(c.business_id));
  }, [filteredBusinesses, campaigns]);

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Customer', to: '/customer/dashboard' },
        { label: 'Explore Businesses' },
      ]}
    >
      <div className="space-y-8">
        <PageHeader
          title="Explore Businesses"
          description="Discover verified local businesses offering published digital loyalty cards."
        />

        {error && (
          <ErrorState
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        )}

        <div className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search business name or description..."
              aria-label="Search businesses"
              className="w-full h-11 pl-9 pr-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0B1512] text-sm text-[#14251F] dark:text-[#EDF4F0] placeholder:text-[#64748B] focus:outline-none focus:border-[#087F5B]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:w-auto">
            <Select
              label=""
              aria-label="Filter by municipality"
              value={municipalityFilter}
              onChange={(e) => setMunicipalityFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All municipalities' },
                ...municipalities.map((m) => ({ value: m.name, label: m.name })),
              ]}
            />
            <Select
              label=""
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All categories' },
                ...BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={3} />
        ) : filteredBusinesses.length === 0 ? (
          <CustomerEmptyState
            icon={<Store className="w-6 h-6" aria-hidden="true" />}
            title="No loyalty cards available yet."
            description="Check back when participating businesses publish their loyalty programs."
            action={
              (search || municipalityFilter !== 'all' || categoryFilter !== 'all') ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setMunicipalityFilter('all');
                    setCategoryFilter('all');
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <section className="space-y-4">
              <h2 className="text-lg font-bold tracking-tight">
                Participating Businesses ({filteredBusinesses.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredBusinesses.map((biz) => (
                  <CustomerBusinessCard
                    key={biz.id}
                    business={biz}
                    campaignCount={campaigns.filter((c) => c.business_id === biz.id).length}
                  />
                ))}
              </div>
            </section>

            {filteredCampaigns.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-lg font-bold tracking-tight">
                  Available Loyalty Cards ({filteredCampaigns.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredCampaigns.map((camp) => (
                    <Link
                      key={camp.id}
                      to={`/customer/loyalty-cards/${camp.id}`}
                      className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 space-y-3 hover:border-[#087F5B]/50 dark:hover:border-[#34D399]/50 transition-colors"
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
                      <div className="flex items-center justify-between gap-2 px-0.5 text-xs">
                        <span className="text-[#64748B] dark:text-[#94ABA0] truncate">
                          {camp.business_municipality} · {camp.eligible_branches.length} branch{camp.eligible_branches.length === 1 ? '' : 'es'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#087F5B] dark:text-[#34D399] shrink-0">
                          <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                          View card
                        </span>
                      </div>
                    </Link>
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
