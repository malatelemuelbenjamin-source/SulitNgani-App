import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  Gift,
  MapPin,
  Store,
  Wallet,
} from 'lucide-react';
import { CustomerLayout } from '@/src/components/customer/CustomerLayout';
import {
  CustomerEmptyState,
  CustomerLoadingSkeleton,
} from '@/src/components/customer/CustomerFeedback';
import { EnrollmentConfirmationDialog } from '@/src/components/customer/EnrollmentConfirmationDialog';
import {
  LoyaltyCardPreview,
  resolveRewardPreviewSummary,
} from '@/src/components/loyalty/LoyaltyCardPreview';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { subscribeLocalDb } from '@/src/services/localDb';
import {
  fetchPublicCampaigns,
  getPublicCampaignByIdSync,
} from '@/src/services/customer/customerDiscoveryService';
import { enrollCustomerInCampaign } from '@/src/services/customer/customerEnrollmentService';
import { getCustomerDataMode } from '@/src/services/customer/customerStorage';
import {
  fetchCustomerWalletCards,
  isCustomerEnrolledInCampaignSync,
} from '@/src/services/customer/customerWalletService';
import { formatManilaDateRange } from '@/src/services/loyalty/loyaltyValidationService';
import type { PublicCampaignSummary } from '@/src/types/customer';

export function CustomerCampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, roles } = useAuth();
  const { showToast } = useToast();
  const dataMode = getCustomerDataMode();

  const [campaign, setCampaign] = useState<PublicCampaignSummary | null>(null);
  const [existingWalletCardId, setExistingWalletCardId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) {
      setCampaign(null);
      setLoading(false);
      return;
    }

    setError(null);
    if (dataMode === 'local') {
      try {
        const found = getPublicCampaignByIdSync(id);
        setCampaign(found);
        if (found && user?.id) {
          const existing = isCustomerEnrolledInCampaignSync(user.id, found.id);
          setExistingWalletCardId(existing?.id ?? null);
        } else {
          setExistingWalletCardId(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load loyalty campaign.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const [camps, wallets] = await Promise.all([
        fetchPublicCampaigns({ includeIneligibleById: id }),
        user?.id ? fetchCustomerWalletCards(user.id) : Promise.resolve([]),
      ]);
      const found = camps.find((c) => c.id === id) || null;
      setCampaign(found);
      const enrolled = found
        ? wallets.find((w) => w.wallet_card.campaign_id === found.id)
        : undefined;
      setExistingWalletCardId(enrolled?.wallet_card.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load loyalty campaign.');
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

  const handleConfirmEnroll = async () => {
    if (!campaign || !user?.id) return;
    setEnrolling(true);
    try {
      const res = await enrollCustomerInCampaign({
        customerId: user.id,
        roles,
        campaignId: campaign.id,
      });
      setConfirmOpen(false);
      setExistingWalletCardId(res.wallet_card.id);
      showToast({
        type: 'success',
        title: res.already_enrolled ? 'Already in your wallet' : 'Added to My Wallet',
        description: res.already_enrolled
          ? `You already hold "${campaign.name}".`
          : `"${campaign.name}" starts at 0 / ${campaign.required_stamps} stamps.`,
      });
      navigate(`/customer/wallet/${res.wallet_card.id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not enroll',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <CustomerLayout
      breadcrumbs={[
        { label: 'Explore', to: '/customer/explore' },
        { label: campaign?.name || 'Loyalty Card' },
      ]}
    >
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={
              campaign
                ? `/customer/businesses/${campaign.business_id}`
                : '/customer/explore'
            }
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#087F5B] dark:text-[#A9BCB3] dark:hover:text-[#34D399] transition-colors min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {campaign ? `Back to ${campaign.business_name}` : 'Back to Explore'}
            </span>
          </Link>
        </div>

        {loading ? (
          <CustomerLoadingSkeleton count={2} />
        ) : error ? (
          <ErrorState
            title="Could not load campaign"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void loadData()}>
                Retry
              </Button>
            }
          />
        ) : !campaign ? (
          <CustomerEmptyState
            icon={<CreditCard className="w-6 h-6" aria-hidden="true" />}
            title="Loyalty card unavailable"
            description="This campaign is either a private draft, removed, or not open to customers."
            action={
              <Link to="/customer/explore">
                <Button variant="primary">Explore Available Cards</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <LoyaltyCardPreview
                businessName={campaign.business_name}
                businessLogoUrl={campaign.business_logo_url}
                campaignName={campaign.name}
                design={campaign.design_config}
                stamp={campaign.stamp_config}
                reward={campaign.reward_config}
                startsAt={campaign.starts_at}
                endsAt={campaign.ends_at}
                noExpiration={campaign.no_expiration}
                collectedStampsOverride={0}
                showModeControls={false}
              />

              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
                Preview shows a fresh card starting at 0 stamps. Stamp collection and
                reward redemption will activate in the next release.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <section className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-7 space-y-5">
                <div className="space-y-2">
                  <Link
                    to={`/customer/businesses/${campaign.business_id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
                  >
                    <Store className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{campaign.business_name}</span>
                  </Link>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                    {campaign.name}
                  </h1>
                  {campaign.description && (
                    <p className="text-sm text-[#475569] dark:text-[#A9BCB3] leading-relaxed">
                      {campaign.description}
                    </p>
                  )}
                </div>

                {existingWalletCardId ? (
                  <div className="rounded-[16px] border border-[#087F5B]/30 bg-[#ECFDF5] dark:bg-[#132920] dark:border-[#34D399]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-2.5 text-sm text-[#064E3B] dark:text-[#A7F3D0]">
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">Already in your wallet</p>
                        <p className="text-xs opacity-90">
                          You can view this card and its rules in your wallet anytime.
                        </p>
                      </div>
                    </div>
                    <Link to={`/customer/wallet/${existingWalletCardId}`} className="shrink-0">
                      <Button variant="primary" size="sm" leftIcon={<Wallet className="w-4 h-4" />}>
                        Open Wallet Card
                      </Button>
                    </Link>
                  </div>
                ) : campaign.is_eligible_for_enrollment ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      variant="primary"
                      size="lg"
                      leftIcon={<Wallet className="w-4 h-4" />}
                      onClick={() => setConfirmOpen(true)}
                    >
                      Add to My Wallet
                    </Button>
                    <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                      Free to enroll · Starts at 0 stamps
                    </span>
                  </div>
                ) : (
                  <div className="rounded-[16px] border border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C] p-4 flex items-start gap-2.5 text-sm text-[#92400E] dark:text-[#FCD34D]">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">Enrollment unavailable</p>
                      <p className="text-xs opacity-90">
                        {campaign.ineligibility_reason ||
                          'This campaign is not accepting new enrollments.'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E8E4] dark:border-[#233830]">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Reward
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {resolveRewardPreviewSummary(campaign.reward_config)}
                    </p>
                    {campaign.reward_config.reward_description && (
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {campaign.reward_config.reward_description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Stamps Required
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
                      {campaign.required_stamps} stamp{campaign.required_stamps === 1 ? '' : 's'}
                    </p>
                    {campaign.reward_config.minimum_purchase_php > 0 && (
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                        Min. purchase: ₱{campaign.reward_config.minimum_purchase_php.toLocaleString('en-PH')}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
                      Validity Schedule
                    </p>
                    <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {formatManilaDateRange(
                        campaign.starts_at,
                        campaign.ends_at,
                        campaign.no_expiration
                      )}
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-4">
                <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Participating Branches
                </h2>
                {campaign.eligible_branches.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                    No active branches are assigned to this campaign right now.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E2E8E4] dark:divide-[#233830]">
                    {campaign.eligible_branches.map((branch) => (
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

              {campaign.reward_config.terms_and_conditions && (
                <section className="rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-2">
                  <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                    Terms &amp; Conditions
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-[#A9BCB3] leading-relaxed whitespace-pre-line">
                    {campaign.reward_config.terms_and_conditions}
                  </p>
                </section>
              )}
            </div>
          </div>
        )}
      </div>

      <EnrollmentConfirmationDialog
        open={confirmOpen}
        campaign={campaign}
        loading={enrolling}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmEnroll()}
      />
    </CustomerLayout>
  );
}
