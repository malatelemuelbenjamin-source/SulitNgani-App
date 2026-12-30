import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Gift, History, Store } from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { RewardStatusBadge } from '@/src/components/reward/RewardStatusBadge';
import { RewardUnlockedBanner } from '@/src/components/reward/RewardUnlockedBanner';
import { Button } from '@/src/components/ui/Button';
import { ErrorState, PageHeader } from '@/src/components/ui/Feedback';
import { formatManilaDate } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { fetchCustomerRewards } from '@/src/services/reward/rewardEligibilityService';
import { getRewardDataMode } from '@/src/services/reward/rewardStorage';
import { cn } from '@/src/lib/utilities/helpers';
import type { LoyaltyRewardView } from '@/src/types/reward';

type FilterTab = 'all' | 'available' | 'in_progress' | 'locked' | 'redeemed' | 'expired';

const TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'available', label: 'Available' },
  { key: 'in_progress', label: 'Claim Active' },
  { key: 'locked', label: 'Locked' },
  { key: 'redeemed', label: 'Redeemed' },
  { key: 'expired', label: 'Expired' },
];

export function CustomerRewardsCenterPage() {
  const { user } = useAuth();
  const db = useLocalDb();
  const [rewards, setRewards] = useState<LoyaltyRewardView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  useDocumentMeta({
    title: 'My Rewards | SulitNgani',
    description: 'View unlocked rewards, generate claim QR codes, and check your redemption history.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCustomerRewards(user.id);
      setRewards(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your rewards.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const counts = useMemo(
    () => ({
      all: rewards.length,
      available: rewards.filter((r) => r.status === 'AVAILABLE').length,
      in_progress: rewards.filter((r) => r.status === 'CLAIM_IN_PROGRESS').length,
      locked: rewards.filter((r) => r.status === 'LOCKED').length,
      redeemed: rewards.filter((r) => r.status === 'REDEEMED').length,
      expired: rewards.filter((r) => r.status === 'EXPIRED' || r.status === 'CANCELLED').length,
    }),
    [rewards]
  );

  const filtered = useMemo(() => {
    switch (activeTab) {
      case 'available':
        return rewards.filter((r) => r.status === 'AVAILABLE');
      case 'in_progress':
        return rewards.filter((r) => r.status === 'CLAIM_IN_PROGRESS');
      case 'locked':
        return rewards.filter((r) => r.status === 'LOCKED');
      case 'redeemed':
        return rewards.filter((r) => r.status === 'REDEEMED');
      case 'expired':
        return rewards.filter((r) => r.status === 'EXPIRED' || r.status === 'CANCELLED');
      default:
        return rewards;
    }
  }, [rewards, activeTab]);

  const firstReady = rewards.find((r) => r.status === 'AVAILABLE');

  return (
    <CustomerLayout breadcrumbs={[{ label: 'Customer', to: '/customer/dashboard' }, { label: 'My Rewards' }]}>
      <div className="space-y-6">
        <PageHeader
          title="My Rewards"
          description={
            getRewardDataMode() === 'local'
              ? 'Development Mode — Local Data · Track unlocked rewards, claim QR codes, and redemptions.'
              : 'Track unlocked rewards, generate claim QR codes, and view your redemption history.'
          }
          action={
            <Link to="/customer/wallet">
              <Button variant="outline" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                My Wallet
              </Button>
            </Link>
          }
        />

        {firstReady && activeTab === 'all' && (
          <RewardUnlockedBanner
            rewardId={firstReady.id}
            rewardName={firstReady.reward_snapshot.reward_name}
            businessName={firstReady.business_name}
          />
        )}

        {/* Filter tabs */}
        <div
          role="tablist"
          aria-label="Filter rewards by status"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'shrink-0 px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors cursor-pointer min-h-[40px] inline-flex items-center gap-1.5',
                  active
                    ? 'bg-[#087F5B] text-white'
                    : 'bg-white dark:bg-[#111E19] border border-[#E2E8E4] dark:border-[#233830] text-[#475569] dark:text-[#A9BCB3] hover:bg-[#F1F5F3] dark:hover:bg-[#1A2D26]'
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'tabular-nums text-[11px] font-bold',
                    active ? 'text-[#D1FAE5]' : 'text-[#64748B] dark:text-[#8BA399]'
                  )}
                >
                  {counts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={3} />
        ) : error ? (
          <ErrorState
            title="Could not load rewards"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <CustomerEmptyState
            icon={<Gift className="w-6 h-6" aria-hidden="true" />}
            title={
              rewards.length === 0
                ? 'No rewards unlocked yet.'
                : 'No rewards match this filter.'
            }
            description={
              rewards.length === 0
                ? 'Wala ka pang reward sa ngayon. Complete a digital loyalty card to unlock your first reward!'
                : 'Try switching tabs to view your other loyalty rewards.'
            }
            action={
              rewards.length === 0 ? (
                <Link to="/customer/explore">
                  <Button variant="primary" size="sm" leftIcon={<Compass className="w-4 h-4" />}>
                    Explore Businesses
                  </Button>
                </Link>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setActiveTab('all')}>
                  Show All Rewards
                </Button>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((reward) => {
              const readyToClaim =
                reward.status === 'AVAILABLE' || reward.status === 'CLAIM_IN_PROGRESS';

              return (
                <article
                  key={reward.id}
                  className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-5 flex flex-col justify-between gap-4 hover:border-[#087F5B]/45 dark:hover:border-[#34D399]/35 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <RewardStatusBadge status={reward.status} />
                      <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                        Cycle {reward.cycle_number}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] inline-flex items-center gap-1.5 min-w-0">
                        {reward.business_logo_url ? (
                          <img
                            src={reward.business_logo_url}
                            alt={reward.business_name}
                            className="w-5 h-5 rounded-md object-cover border border-[#E2E8E4] dark:border-[#233830] shrink-0"
                          />
                        ) : (
                          <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{reward.business_name}</span>
                      </p>
                      <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] leading-snug">
                        {reward.reward_snapshot.reward_name}
                      </h3>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
                        {reward.campaign_name}
                      </p>
                    </div>

                    {reward.status === 'LOCKED' && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569] dark:text-[#A9BCB3]">
                          <span>Stamps collected</span>
                          <span className="tabular-nums">
                            {reward.collected_stamps}/{reward.required_stamps}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#E8EFEA] dark:bg-[#1D3129] overflow-hidden">
                          <div
                            className="h-full bg-[#087F5B] dark:bg-[#34D399]"
                            style={{ width: `${Math.min(100, reward.progress_percentage)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {reward.expires_at && reward.status !== 'REDEEMED' && (
                      <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                        Valid until {formatManilaDate(reward.expires_at)}
                      </p>
                    )}

                    {reward.status === 'REDEEMED' && reward.redeemed_at && (
                      <p className="text-[11px] text-[#087F5B] dark:text-[#34D399] font-medium tabular-nums">
                        Redeemed on {formatManilaDate(reward.redeemed_at)}
                        {reward.redeemed_branch_name ? ` · ${reward.redeemed_branch_name}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                    {readyToClaim ? (
                      <Link to={`/customer/rewards/${reward.id}/claim`} className="flex-1">
                        <Button
                          variant="primary"
                          size="sm"
                          fullWidth
                          rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                          className="min-h-[40px]"
                        >
                          Claim Reward
                        </Button>
                      </Link>
                    ) : (
                      <Link to={`/customer/rewards/${reward.id}`} className="flex-1">
                        <Button variant="outline" size="sm" fullWidth className="min-h-[40px]">
                          View Details
                        </Button>
                      </Link>
                    )}
                    <Link
                      to={`/customer/rewards/${reward.id}/history`}
                      aria-label={`History for ${reward.reward_snapshot.reward_name}`}
                    >
                      <Button variant="ghost" size="sm" className="min-h-[40px] min-w-[40px] px-2">
                        <History className="w-4 h-4" aria-hidden="true" />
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
