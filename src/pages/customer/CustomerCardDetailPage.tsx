import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Gift,
  History,
  MapPin,
  QrCode,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import { StampProgressIndicator } from '@/src/components/stamp/StampProgressIndicator';
import { RewardUnlockedBanner } from '@/src/components/reward/RewardUnlockedBanner';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
  WalletStatusBadge,
} from '@/src/components/customer/CustomerFeedback';
import {
  LoyaltyCardPreview,
  resolveRewardPreviewSummary,
} from '@/src/components/loyalty/LoyaltyCardPreview';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useCustomerData } from '@/src/hooks/useCustomerData';
import { formatManilaDateRange } from '@/src/services/loyalty/loyaltyValidationService';
import { fetchCustomerRewards } from '@/src/services/reward/rewardEligibilityService';
import type { LoyaltyRewardView } from '@/src/types/reward';

export function CustomerCardDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { walletCards, loading, error, reload } = useCustomerData(user?.id);
  const [linkedReward, setLinkedReward] = useState<LoyaltyRewardView | null>(null);

  const card = walletCards.find((w) => w.wallet_card.id === id) || null;

  useEffect(() => {
    if (!user?.id || !id) {
      setLinkedReward(null);
      return;
    }
    void fetchCustomerRewards(user.id)
      .then((list) => {
        setLinkedReward(list.find((r) => r.wallet_card_id === id) || null);
      })
      .catch(() => {
        setLinkedReward(null);
      });
  }, [user?.id, id, card?.collected_stamps, card?.is_completed]);
  const enrolledDate = card
    ? new Date(card.wallet_card.enrolled_at).toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'My Wallet', to: '/customer/wallet' },
        { label: card?.campaign_name || 'Card Detail' },
      ]}
    >
      <div className="space-y-8">
        <div>
          <Link
            to="/customer/wallet"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] transition-colors min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to My Wallet</span>
          </Link>
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Could not load wallet card"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void reload()}>
                Retry
              </Button>
            }
          />
        ) : !card ? (
          <CustomerEmptyState
            icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
            title="Wallet card not found"
            description="This loyalty card does not exist in your wallet or you do not have access to view it."
            action={
              <Link to="/customer/wallet">
                <Button variant="primary">Return to My Wallet</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <LoyaltyCardPreview
                businessName={card.business_name}
                businessLogoUrl={card.business_logo_url}
                campaignName={card.campaign_name}
                design={card.design_config}
                stamp={card.stamp_config}
                reward={card.reward_config}
                startsAt={card.starts_at}
                endsAt={card.ends_at}
                noExpiration={card.no_expiration}
                collectedStampsOverride={card.collected_stamps}
                showModeControls={false}
              />

              <div className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                    Verified Progress
                  </span>
                  <WalletStatusBadge status={card.status} />
                </div>

                <StampProgressIndicator
                  collected={card.collected_stamps}
                  required={card.required_stamps}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {linkedReward &&
                  (linkedReward.status === 'AVAILABLE' ||
                    linkedReward.status === 'CLAIM_IN_PROGRESS') ? (
                    <Link to={`/customer/rewards/${linkedReward.id}`}>
                      <Button
                        variant="primary"
                        size="md"
                        fullWidth
                        leftIcon={<Gift className="w-4 h-4" />}
                      >
                        Claim Reward
                      </Button>
                    </Link>
                  ) : linkedReward && linkedReward.status === 'REDEEMED' ? (
                    <Link to={`/customer/rewards/${linkedReward.id}`}>
                      <Button
                        variant="secondary"
                        size="md"
                        fullWidth
                        leftIcon={<Gift className="w-4 h-4" />}
                      >
                        {linkedReward.can_start_next_cycle
                          ? 'View Reward / Next Cycle'
                          : 'View Reward Receipt'}
                      </Button>
                    </Link>
                  ) : (
                    <Link
                      to={`/customer/wallet/${card.wallet_card.id}/qr`}
                      className={card.status !== 'active' || card.is_completed ? 'pointer-events-none opacity-55' : ''}
                    >
                      <Button
                        variant="primary"
                        size="md"
                        fullWidth
                        disabled={card.status !== 'active' || Boolean(card.is_completed)}
                        leftIcon={<QrCode className="w-4 h-4" />}
                      >
                        Show My QR Code
                      </Button>
                    </Link>
                  )}
                  <Link to={`/customer/wallet/${card.wallet_card.id}/history`}>
                    <Button
                      variant="outline"
                      size="md"
                      fullWidth
                      leftIcon={<History className="w-4 h-4" />}
                    >
                      Stamp History
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              {linkedReward &&
                (linkedReward.status === 'AVAILABLE' ||
                  linkedReward.status === 'CLAIM_IN_PROGRESS') && (
                  <RewardUnlockedBanner
                    rewardName={linkedReward.reward_snapshot.reward_name}
                    businessName={linkedReward.business_name}
                    rewardId={linkedReward.id}
                  />
                )}
              <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-7 space-y-5">
                <div className="space-y-2">
                  <Link
                    to={`/customer/businesses/${card.wallet_card.business_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
                  >
                    <Store className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{card.business_name}</span>
                  </Link>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                    {card.campaign_name}
                  </h1>
                  {card.campaign_description && (
                    <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                      {card.campaign_description}
                    </p>
                  )}
                </div>

                {card.status !== 'active' && card.status_reason && (
                  <div className="rounded-[16px] border border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C] p-4 flex items-start gap-2.5 text-sm text-[#92400E] dark:text-[#FCD34D]">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">Status notice</p>
                      <p className="text-xs opacity-90">{card.status_reason}</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E8E4] dark:border-[#233830]">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Reward Details
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {resolveRewardPreviewSummary(card.reward_config)}
                    </p>
                    {card.reward_config.reward_description && (
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {card.reward_config.reward_description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Campaign Schedule
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {formatManilaDateRange(
                        card.starts_at,
                        card.ends_at,
                        card.no_expiration
                      )}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
                      Added to Wallet
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {enrolledDate}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Rule Snapshot
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {card.is_version_snapshot && card.version_number
                        ? `Version ${card.version_number} locked`
                        : 'Campaign baseline'}
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Eligible Branches
                </h2>
                {card.eligible_branches.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                    Branch availability details are currently unavailable.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E2E8E4] dark:divide-[#233830]">
                    {card.eligible_branches.map((branch) => (
                      <li key={branch.id} className="py-3 first:pt-0 last:pb-0 space-y-0.5">
                        <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                          {branch.branch_name}
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {branch.address ? `${branch.address}, ` : ''}
                            {branch.municipality}, {branch.province}
                          </span>
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {card.reward_config.terms_and_conditions && (
                <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-2">
                  <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                    Terms &amp; Conditions
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#A9BCB3] leading-relaxed whitespace-pre-line">
                    {card.reward_config.terms_and_conditions}
                  </p>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
