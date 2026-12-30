import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Gift,
  History,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { RewardStatusBadge } from '@/src/components/reward/RewardStatusBadge';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import {
  fetchCustomerRewards,
  startNextLoyaltyCycle,
} from '@/src/services/reward/rewardEligibilityService';
import type { LoyaltyRewardView } from '@/src/types/reward';

export function CustomerRewardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, roles } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [reward, setReward] = useState<LoyaltyRewardView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingCycle, setStartingCycle] = useState(false);

  useDocumentMeta({
    title: 'Reward Details | SulitNgani',
    description: 'Review reward eligibility, participating branches, and claim instructions.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user?.id || !id) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchCustomerRewards(user.id);
      setReward(list.find((r) => r.id === id) || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reward details.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, id]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const handleStartNextCycle = async () => {
    if (!user?.id || !reward) return;
    setStartingCycle(true);
    try {
      const res = await startNextLoyaltyCycle({
        customerId: user.id,
        roles,
        rewardId: reward.id,
      });
      showToast({
        type: 'success',
        title: `Cycle ${res.cycle_number} started!`,
        description: 'Your new loyalty card is ready in your wallet. Previous records are preserved.',
      });
      navigate(`/customer/wallet/${res.wallet_card.id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not start next cycle',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setStartingCycle(false);
    }
  };

  const canClaim =
    reward &&
    (reward.status === 'AVAILABLE' || reward.status === 'CLAIM_IN_PROGRESS') &&
    reward.is_eligible_for_claim;

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'My Rewards', to: '/customer/rewards' },
        { label: reward?.reward_snapshot.reward_name || 'Reward Detail' },
      ]}
    >
      <div className="space-y-6 max-w-4xl">
        <Link
          to="/customer/rewards"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to My Rewards</span>
        </Link>

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Could not load reward"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : !reward ? (
          <CustomerEmptyState
            icon={<Gift className="w-6 h-6" aria-hidden="true" />}
            title="Reward not found"
            description="This reward does not exist in your account or you do not have access to view it."
            action={
              <Link to="/customer/rewards">
                <Button variant="primary">Return to My Rewards</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-6">
            <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <RewardStatusBadge status={reward.status} />
                    <span className="text-xs font-semibold text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                      Cycle {reward.cycle_number}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] inline-flex items-center gap-1.5">
                    {reward.business_logo_url ? (
                      <img
                        src={reward.business_logo_url}
                        alt={reward.business_name}
                        className="w-5 h-5 rounded-md object-cover border border-[#E2E8E4] dark:border-[#233830] shrink-0"
                      />
                    ) : (
                      <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{reward.business_name}</span>
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                    {reward.reward_snapshot.reward_name}
                  </h1>
                  {reward.reward_snapshot.reward_description && (
                    <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                      {reward.reward_snapshot.reward_description}
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-3 pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                {canClaim && (
                  <Link to={`/customer/rewards/${reward.id}/claim`}>
                    <Button
                      variant="primary"
                      size="md"
                      leftIcon={<QrCode className="w-4 h-4" />}
                      className="min-h-[44px]"
                    >
                      Claim Reward
                    </Button>
                  </Link>
                )}

                {reward.can_start_next_cycle && (
                  <Button
                    variant="primary"
                    size="md"
                    loading={startingCycle}
                    onClick={() => void handleStartNextCycle()}
                    leftIcon={<RefreshCw className="w-4 h-4" />}
                    className="min-h-[44px]"
                  >
                    Start Next Cycle
                  </Button>
                )}

                {reward.active_cycle_wallet_card_id && (
                  <Link to={`/customer/wallet/${reward.active_cycle_wallet_card_id}`}>
                    <Button variant="secondary" size="md" className="min-h-[44px]">
                      Open Active Cycle Card
                    </Button>
                  </Link>
                )}

                <Link to={`/customer/rewards/${reward.id}/history`}>
                  <Button
                    variant="outline"
                    size="md"
                    leftIcon={<History className="w-4 h-4" />}
                    className="min-h-[44px]"
                  >
                    Redemption History
                  </Button>
                </Link>

                <Link to={`/customer/wallet/${reward.wallet_card_id}`}>
                  <Button variant="ghost" size="md" className="min-h-[44px]">
                    View Loyalty Card
                  </Button>
                </Link>
              </div>

              {!reward.is_eligible_for_claim &&
                reward.status !== 'REDEEMED' &&
                reward.ineligibility_reason && (
                  <div className="rounded-[16px] border border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C] p-4 text-xs font-medium text-[#92400E] dark:text-[#FCD34D]">
                    {reward.ineligibility_reason}
                  </div>
                )}

              {/* Metadata grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E8E4] dark:border-[#233830]">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                    Campaign
                  </p>
                  <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                    {reward.campaign_name}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                    Stamp Progress
                  </p>
                  <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
                    {reward.collected_stamps} / {reward.required_stamps} stamps
                  </p>
                </div>

                {reward.unlocked_at && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Unlocked
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
                      {formatManilaDateTime(reward.unlocked_at)}
                    </p>
                  </div>
                )}

                {reward.expires_at && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                      Valid Until
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
                      {formatManilaDateTime(reward.expires_at)}
                    </p>
                  </div>
                )}

                {reward.redeemed_at && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                      Redeemed At
                    </p>
                    <p className="text-sm font-semibold text-[#087F5B] dark:text-[#34D399] tabular-nums">
                      {formatManilaDateTime(reward.redeemed_at)}
                      {reward.redeemed_branch_name ? ` · ${reward.redeemed_branch_name}` : ''}
                    </p>
                  </div>
                )}

                {reward.latest_redemption_ref && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                      Receipt Reference
                    </p>
                    <p className="font-mono text-sm font-bold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
                      {reward.latest_redemption_ref}
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                    Snapshot Rule
                  </p>
                  <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                    {reward.reward_snapshot.campaign_version_number
                      ? `Campaign v${reward.reward_snapshot.campaign_version_number} locked`
                      : 'Enrollment snapshot locked'}
                  </p>
                </div>
              </div>
            </section>

            {/* Eligible branches */}
            <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
              <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Eligible Branches for Redemption
              </h2>
              {reward.eligible_branches.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                  No active branch details are currently listed for this reward.
                </p>
              ) : (
                <ul className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                  {reward.eligible_branches.map((branch) => (
                    <li key={branch.id} className="py-3 first:pt-0 last:pb-0 space-y-0.5">
                      <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                        {branch.branch_name}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {branch.address ? `${branch.address}, ` : ''}
                          {branch.municipality}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {reward.reward_snapshot.terms_and_conditions && (
              <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-2">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Redemption Conditions
                </h2>
                <p className="text-xs text-[#475569] dark:text-[#A9BCB3] leading-relaxed whitespace-pre-line">
                  {reward.reward_snapshot.terms_and_conditions}
                </p>
              </section>
            )}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
