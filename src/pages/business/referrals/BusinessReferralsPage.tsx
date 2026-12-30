import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  Share2,
  Users,
  XCircle,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { PromotionPermissionGuard } from '@/src/components/promotion/PromotionPermissionGuard';
import {
  QUALIFICATION_LABELS,
  REFERRAL_REWARD_LABELS,
  ReferralStatusBadge,
} from '@/src/components/promotion/PromotionBadges';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, ErrorState, LoadingSpinner, PageHeader } from '@/src/components/ui/Feedback';
import { Modal } from '@/src/components/ui/Modal';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { fetchBusinessPromotions } from '@/src/services/promotion/promotionService';
import {
  createReferralCampaign,
  fetchBusinessReferrals,
  qualifyAndRewardReferral,
  rejectReferral,
} from '@/src/services/promotion/referralService';
import type {
  PromotionalCampaign,
  ReferralCampaign,
  ReferralQualificationRule,
  ReferralRewardKind,
  ReferralTransaction,
} from '@/src/types/promotion';

export function BusinessReferralsPage() {
  const { id } = useParams<{ id?: string }>();
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [campaigns, setCampaigns] = useState<ReferralCampaign[]>([]);
  const [referrals, setReferrals] = useState<ReferralTransaction[]>([]);
  const [promotions, setPromotions] = useState<PromotionalCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create campaign modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rewardKind, setRewardKind] = useState<ReferralRewardKind>('digital_coupon');
  const [rewardPromoId, setRewardPromoId] = useState('');
  const [rewardLabel, setRewardLabel] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [qualRule, setQualRule] = useState<ReferralQualificationRule>('first_stamp');
  const [maxReferrals, setMaxReferrals] = useState('');
  const [perCustomerLimit, setPerCustomerLimit] = useState('5');
  const [endsAt, setEndsAt] = useState('');
  const [savingCampaign, setSavingCampaign] = useState(false);

  // Qualify / Reject modal state
  const [qualRefInput, setQualRefInput] = useState('');
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useDocumentMeta({
    title: id ? 'Referral Detail | SulitNgani' : 'Referral Campaigns | SulitNgani',
    description: 'Configure non-cash referral campaigns, verify qualifying customer actions, and issue rewards once.',
    noIndex: true,
  });

  const load = useCallback(async () => {
    if (!user || !business) return;
    setLoading(true);
    setError(null);
    try {
      const [refData, promoList] = await Promise.all([
        fetchBusinessReferrals({ actorId: user.id, businessId: business.id }),
        fetchBusinessPromotions({ actorId: user.id, businessId: business.id }).catch(() => []),
      ]);
      setCampaigns(refData.campaigns);
      setReferrals(refData.referrals);
      setPromotions(promoList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load referrals.');
    } finally {
      setLoading(false);
    }
  }, [user, business]);

  useEffect(() => {
    void load();
  }, [load, db]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !business) return;
    setSavingCampaign(true);
    try {
      await createReferralCampaign({
        actorId: user.id,
        businessId: business.id,
        input: {
          name,
          description,
          starts_at: new Date().toISOString(),
          ends_at: endsAt ? new Date(`${endsAt}T23:59:59+08:00`).toISOString() : null,
          eligible_branch_ids: authorizedBranches.map((b) => b.id),
          reward_kind: rewardKind,
          reward_promotion_id:
            rewardKind === 'digital_coupon' || rewardKind === 'promotional_discount'
              ? rewardPromoId || null
              : null,
          reward_label: rewardLabel,
          reward_description: rewardDesc,
          qualification_rule: qualRule,
          max_referrals: maxReferrals ? Number(maxReferrals) : null,
          per_customer_limit: Number(perCustomerLimit) || 1,
        },
      });
      setCreateOpen(false);
      setName('');
      setDescription('');
      setRewardLabel('');
      setRewardDesc('');
      setRewardPromoId('');
      setMaxReferrals('');
      setEndsAt('');
      showToast({
        type: 'success',
        title: 'Referral campaign created',
        description: 'Customers can now share their referral codes toward this campaign.',
      });
      await load();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not create campaign',
        description: err instanceof Error ? err.message : 'Check form details.',
      });
    } finally {
      setSavingCampaign(false);
    }
  };

  const detailRef = id ? referrals.find((r) => r.id === id) || null : null;

  const handleQualify = async () => {
    if (!user || !business || !detailRef) return;
    setActing(true);
    setActionError(null);
    try {
      const res = await qualifyAndRewardReferral({
        actorId: user.id,
        businessId: business.id,
        referralId: detailRef.id,
        qualificationReference: qualRefInput,
      });
      setQualRefInput('');
      showToast({
        type: 'success',
        title: 'Referral qualified & rewarded',
        description: res.issued_coupon
          ? `Issued coupon ${res.issued_coupon.coupon_code} to ${detailRef.referrer_display_name}.`
          : `Marked referral as rewarded.`,
      });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to qualify referral.');
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    if (!user || !business || !detailRef) return;
    setActing(true);
    setActionError(null);
    try {
      await rejectReferral({
        actorId: user.id,
        businessId: business.id,
        referralId: detailRef.id,
        reason: rejectReasonInput,
      });
      setRejectReasonInput('');
      showToast({
        type: 'info',
        title: 'Referral rejected',
        description: 'Documented rejection reason saved.',
      });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to reject referral.');
    } finally {
      setActing(false);
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Promotions', to: '/business/promotions' },
        ...(id
          ? [{ label: 'Referrals', to: '/business/referrals' }, { label: 'Detail' }]
          : [{ label: 'Referrals' }]),
      ]}
    >
      <PromotionPermissionGuard
        requiredPermissions={['referrals.view', 'referrals.manage', 'referrals.history']}
        fallbackTitle="Referral Access Restricted"
        fallbackDescription="Your role does not have permission to view or manage referral campaigns."
      >
        {loading ? (
          <div className="py-16 flex justify-center">
            <LoadingSpinner label="Loading referrals..." />
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load referrals"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          />
        ) : id ? (
          detailRef ? (
            <div className="space-y-6 max-w-3xl">
              <Link
                to="/business/referrals"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to Referrals
              </Link>

              <PageHeader
                title={`Referral: ${detailRef.referred_display_name}`}
                description={`Referred by ${detailRef.referrer_display_name} (${detailRef.referral_code})`}
                action={<ReferralStatusBadge status={detailRef.status} />}
              />

              <Card className="p-6 space-y-4">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Referrer</dt>
                    <dd className="font-semibold">{detailRef.referrer_display_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Referred Customer</dt>
                    <dd className="font-semibold">{detailRef.referred_display_name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Qualification Rule</dt>
                    <dd className="font-medium">{QUALIFICATION_LABELS[detailRef.qualification_rule]}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Configured Reward</dt>
                    <dd className="font-medium">
                      {detailRef.reward_label || 'Pending campaign reward'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Recorded (Manila)</dt>
                    <dd className="tabular-nums">{formatManilaDateTime(detailRef.created_at)}</dd>
                  </div>
                  {detailRef.qualified_by_reference && (
                    <div>
                      <dt className="text-xs text-[#64748B] dark:text-[#94ABA0]">Qualification Reference</dt>
                      <dd className="font-mono font-semibold">{detailRef.qualified_by_reference}</dd>
                    </div>
                  )}
                  {detailRef.rejection_reason && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-[#DC2626] dark:text-[#F87171]">Rejection Reason</dt>
                      <dd className="text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5]">
                        {detailRef.rejection_reason}
                      </dd>
                    </div>
                  )}
                </dl>
              </Card>

              {detailRef.status === 'PENDING' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="p-5 space-y-3">
                    <h3 className="text-sm font-bold text-[#064E3B] dark:text-[#6EE7B7]">
                      Qualify &amp; Issue Reward
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                      Enter the verified stamp, receipt, or registration reference. Rewards are issued atomically once.
                    </p>
                    <input
                      type="text"
                      value={qualRefInput}
                      onChange={(e) => setQualRefInput(e.target.value)}
                      placeholder="e.g. STAMP-TX-1042 or OR-8821"
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      loading={acting}
                      disabled={!qualRefInput.trim()}
                      leftIcon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() => void handleQualify()}
                    >
                      Qualify &amp; Reward
                    </Button>
                  </Card>

                  <Card className="p-5 space-y-3">
                    <h3 className="text-sm font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                      Reject Referral
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                      Document why this referral does not meet campaign eligibility rules.
                    </p>
                    <input
                      type="text"
                      value={rejectReasonInput}
                      onChange={(e) => setRejectReasonInput(e.target.value)}
                      placeholder="Reason (minimum 5 characters)"
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      fullWidth
                      loading={acting}
                      disabled={rejectReasonInput.trim().length < 5}
                      leftIcon={<XCircle className="w-4 h-4" />}
                      onClick={() => void handleReject()}
                    >
                      Reject Referral
                    </Button>
                  </Card>
                </div>
              )}

              {actionError && (
                <p role="alert" className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]">
                  {actionError}
                </p>
              )}
            </div>
          ) : (
            <EmptyState
              icon={<Users className="w-6 h-6" aria-hidden="true" />}
              title="Referral not found"
              description="This referral record does not exist."
              action={
                <Link to="/business/referrals">
                  <Button variant="outline" size="sm">
                    Back to Referrals
                  </Button>
                </Link>
              }
            />
          )
        ) : (
          <div className="space-y-6">
            <PageHeader
              title="Referral Program"
              description="Reward customers with digital coupons or loyalty offers when invited friends qualify. No cash commissions or MLM payouts."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setCreateOpen(true)}
                >
                  New Referral Campaign
                </Button>
              }
            />

            {/* Referral Campaigns */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Active Referral Campaigns ({campaigns.length})
              </h2>
              {campaigns.length === 0 ? (
                <Card className="p-6 text-center space-y-2">
                  <Share2 className="w-6 h-6 text-[#087F5B] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold">No referral campaigns yet</p>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                    Create a campaign to link qualified referrals with a digital coupon or loyalty reward.
                  </p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {campaigns.map((camp) => (
                    <Card key={camp.id} className="p-5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
                          {camp.name}
                        </h3>
                        <span className="text-[11px] font-bold rounded-[8px] border border-[#6EE7B7] bg-[#D1FAE5] text-[#064E3B] px-2 py-0.5">
                          {REFERRAL_REWARD_LABELS[camp.reward_kind]}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                        {camp.description || 'No description provided.'}
                      </p>
                      <div className="pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A] text-xs space-y-1">
                        <p>
                          <strong>Reward:</strong> {camp.reward_label}
                        </p>
                        <p>
                          <strong>Qualifies on:</strong> {QUALIFICATION_LABELS[camp.qualification_rule]}
                        </p>
                        <p className="tabular-nums text-[#64748B] dark:text-[#94ABA0]">
                          Limit: {camp.per_customer_limit} per customer
                          {camp.max_referrals ? ` · ${camp.max_referrals} total max` : ''}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Referral Tracking Table */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#14251F] dark:text-[#EDF4F0]">
                Referral Tracking ({referrals.length})
              </h2>
              {referrals.length === 0 ? (
                <EmptyState
                  icon={<Users className="w-6 h-6" aria-hidden="true" />}
                  title="No referrals recorded yet"
                  description="When customers share their SULIT code and invite friends, pending and qualified referrals appear here."
                />
              ) : (
                <Card className="p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F7F9F7] dark:bg-[#0F1C18] border-b border-[#E2E8E4] dark:border-[#233830] text-[#64748B] dark:text-[#94ABA0]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Referrer</th>
                          <th className="px-4 py-3 font-semibold">Invited Friend</th>
                          <th className="px-4 py-3 font-semibold">Code</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Reward</th>
                          <th className="px-4 py-3 font-semibold">Recorded</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                        {referrals.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F7F9F7]/70 dark:hover:bg-[#162721]/50">
                            <td className="px-4 py-3 font-semibold">
                              <Link
                                to={`/business/referrals/${r.id}`}
                                className="text-[#087F5B] dark:text-[#34D399] hover:underline"
                              >
                                {r.referrer_display_name}
                              </Link>
                            </td>
                            <td className="px-4 py-3">{r.referred_display_name}</td>
                            <td className="px-4 py-3 font-mono font-bold">{r.referral_code}</td>
                            <td className="px-4 py-3">
                              <ReferralStatusBadge status={r.status} />
                            </td>
                            <td className="px-4 py-3 text-[#64748B] dark:text-[#94ABA0]">
                              {r.reward_label || '—'}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-[#64748B] dark:text-[#94ABA0]">
                              {formatManilaDateTime(r.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </div>

            <Modal
              open={createOpen}
              onClose={() => setCreateOpen(false)}
              title="Create Referral Campaign"
              description="Configure non-cash referral rewards (digital coupons, loyalty rewards, or promotional discounts)."
              maxWidth="lg"
            >
              <form onSubmit={(e) => void handleCreateCampaign(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Campaign Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Invite a Friend Coffee Bonus"
                    className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] p-3 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Reward Kind</label>
                    <select
                      value={rewardKind}
                      onChange={(e) => setRewardKind(e.target.value as ReferralRewardKind)}
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
                    >
                      <option value="digital_coupon">Digital Coupon</option>
                      <option value="promotional_discount">Promotional Discount</option>
                      <option value="loyalty_reward">Loyalty Reward</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Qualification Rule</label>
                    <select
                      value={qualRule}
                      onChange={(e) => setQualRule(e.target.value as ReferralQualificationRule)}
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
                    >
                      <option value="first_stamp">First verified stamp</option>
                      <option value="first_purchase">First eligible purchase</option>
                      <option value="new_registration">New customer registration</option>
                    </select>
                  </div>
                </div>
                {(rewardKind === 'digital_coupon' || rewardKind === 'promotional_discount') && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Linked Promotion Coupon (optional)
                    </label>
                    <select
                      value={rewardPromoId}
                      onChange={(e) => setRewardPromoId(e.target.value)}
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-xs"
                    >
                      <option value="">None (manual fulfillment label only)</option>
                      {promotions
                        .filter((p) => p.status !== 'ARCHIVED')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Reward Label *</label>
                    <input
                      required
                      value={rewardLabel}
                      onChange={(e) => setRewardLabel(e.target.value)}
                      placeholder="e.g. PHP 50 Off Coupon"
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">End Date (optional)</label>
                    <input
                      type="date"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Max Total Referrals</label>
                    <input
                      type="number"
                      min="1"
                      value={maxReferrals}
                      onChange={(e) => setMaxReferrals(e.target.value)}
                      placeholder="Unlimited"
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Per-Customer Limit *</label>
                    <input
                      required
                      type="number"
                      min="1"
                      value={perCustomerLimit}
                      onChange={(e) => setPerCustomerLimit(e.target.value)}
                      className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Reward Details</label>
                  <input
                    value={rewardDesc}
                    onChange={(e) => setRewardDesc(e.target.value)}
                    placeholder="Terms or notes shown to customers"
                    className="w-full h-10 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C423A] bg-white dark:bg-[#0F1C18] px-3 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" type="button" onClick={() => setCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" type="submit" loading={savingCampaign}>
                    Create Campaign
                  </Button>
                </div>
              </form>
            </Modal>
          </div>
        )}
      </PromotionPermissionGuard>
    </BusinessDashboardLayout>
  );
}
