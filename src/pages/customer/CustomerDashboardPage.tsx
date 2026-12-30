import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Store, User, Wallet } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { CustomerWalletCard } from '@/src/components/customer/CustomerWalletCard';
import { CustomerBusinessCard } from '@/src/components/customer/CustomerBusinessCard';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { Avatar, ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  fetchPublicCampaigns,
  fetchPublicEligibleBusinesses,
} from '@/src/services/customer/customerDiscoveryService';
import { fetchCustomerRewards } from '@/src/services/reward/rewardEligibilityService';
import { getFirstName } from '@/src/lib/utilities/helpers';
import type { PublicBusinessSummary, PublicCampaignSummary } from '@/src/types/customer';
import type { LoyaltyRewardView } from '@/src/types/reward';

export function CustomerDashboardPage() {
  const { user, profile: baseProfile } = useAuth();
  const { profile, walletCards, loading, error, reload } = useCustomerData(user?.id);
  const [businesses, setBusinesses] = useState<PublicBusinessSummary[]>([]);
  const [campaigns, setCampaigns] = useState<PublicCampaignSummary[]>([]);
  const [rewards, setRewards] = useState<LoyaltyRewardView[]>([]);

  useDocumentMeta({
    title: 'My SulitNgani | Customer Dashboard',
    description: 'View your digital loyalty wallet, card progress, and participating local businesses.',
    noIndex: true,
  });

  useEffect(() => {
    void Promise.all([
      fetchPublicEligibleBusinesses(),
      fetchPublicCampaigns(),
      user?.id ? fetchCustomerRewards(user.id) : Promise.resolve([]),
    ])
      .then(([b, c, r]) => {
        setBusinesses(b);
        setCampaigns(c);
        setRewards(r);
      })
      .catch(() => {
        setBusinesses([]);
        setCampaigns([]);
        setRewards([]);
      });
  }, [user?.id, walletCards.length]);

  const displayName = profile?.full_name || baseProfile?.full_name || user?.email?.split('@')[0] || 'Member';
  const firstName = getFirstName(displayName);
  const avatarUrl = profile?.avatar_url || baseProfile?.avatar_url || null;

  // Real verified ledger counts only
  const totalCards = walletCards.length;
  const activeCards = walletCards.filter((c) => c.status === 'active').length;
  const completedCards = walletCards.filter((c) => c.is_completed).length;
  const availableRewards = rewards.filter(
    (r) => r.status === 'AVAILABLE' || r.status === 'CLAIM_IN_PROGRESS'
  ).length;

  return (
    <CustomerLayout breadcrumbs={[{ label: 'Customer' }, { label: 'My SulitNgani' }]}>
      <div className="space-y-8">
        <PageHeader
          title="My SulitNgani"
          description={`Welcome back, ${firstName}. Manage your digital loyalty cards and discover participating businesses.`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/customer/explore">
                <Button variant="outline" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                  Explore Businesses
                </Button>
              </Link>
              <Link to="/customer/wallet">
                <Button variant="primary" size="sm" leftIcon={<Wallet className="w-4 h-4" />}>
                  Open My Wallet
                </Button>
              </Link>
            </div>
          }
        />

        {/* Profile Greeting Banner */}
        <div className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar name={displayName} src={avatarUrl} size="lg" />
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-base font-bold truncate">{displayName}</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
                {profile?.municipality_name
                  ? `${profile.municipality_name}${profile.barangay ? `, ${profile.barangay}` : ''} · ${profile.province_name}`
                  : user?.email}
              </p>
            </div>
          </div>
          <Link to="/customer/profile" className="shrink-0">
            <Button variant="ghost" size="sm" leftIcon={<User className="w-4 h-4" />}>
              View Profile
            </Button>
          </Link>
        </div>

        {error && (
          <ErrorState
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Retry
              </Button>
            }
          />
        )}

        {/* Real Summary Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Cards', value: totalCards, tone: 'text-[#14251F] dark:text-[#EDF4F0]', to: '/customer/wallet' },
            { label: 'Active Cards', value: activeCards, tone: 'text-[#087F5B] dark:text-[#34D399]', to: '/customer/wallet' },
            { label: 'Completed Cards', value: completedCards, tone: 'text-[#14251F] dark:text-[#EDF4F0]', to: '/customer/wallet' },
            { label: 'Available Rewards', value: availableRewards, tone: 'text-[#B45309] dark:text-[#FBBF24]', to: '/customer/rewards' },
          ].map((kpi) => (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-5 space-y-1.5 hover:border-[#087F5B]/50 dark:hover:border-[#34D399]/40 transition-colors"
            >
              <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">{kpi.label}</p>
              <p className={`text-3xl font-bold tabular-nums ${kpi.tone}`}>{kpi.value}</p>
            </Link>
          ))}
        </div>

        {/* Recently Added Cards */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold tracking-tight">My Loyalty Cards</h2>
            {walletCards.length > 0 && (
              <Link
                to="/customer/wallet"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
              >
                Open My Wallet
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}
          </div>

          {loading ? (
            <CustomerLoadingSkeleton count={2} />
          ) : walletCards.length === 0 ? (
            <CustomerEmptyState
              icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
              title="Your wallet is empty."
              description="Discover participating businesses and add your first digital loyalty card."
              action={
                <Link to="/customer/explore">
                  <Button variant="primary" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                    Explore Businesses
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {walletCards.slice(0, 3).map((card) => (
                <CustomerWalletCard key={card.wallet_card.id} card={card} />
              ))}
            </div>
          )}
        </section>

        {/* Participating Businesses */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold tracking-tight">Participating Businesses</h2>
            <Link
              to="/customer/explore"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
            >
              Browse all
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {businesses.length === 0 ? (
            <CustomerEmptyState
              icon={<Store className="w-6 h-6" aria-hidden="true" />}
              title="No loyalty cards available yet."
              description="Check back when participating businesses publish their loyalty programs."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {businesses.slice(0, 3).map((biz) => (
                <CustomerBusinessCard
                  key={biz.id}
                  business={biz}
                  campaignCount={campaigns.filter((c) => c.business_id === biz.id).length}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </CustomerLayout>
  );
}
