import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Gift,
  Mail,
  QrCode,
  RotateCcw,
  Share2,
  ShieldCheck,
  Store,
  Tag,
  Ticket,
  UserCheck,
  Users,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Avatar, EmptyState, ErrorState } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import {
  BusinessStatusBadge,
  formatManilaDate,
  formatManilaDateTime,
  PlanUsageIndicator,
  SubscriptionBadge,
} from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { getLatestVerificationForBusiness } from '@/src/services/adminStore';
import {
  calculateProfileCompletion,
  getActivePlanAndLimits,
  getBusinessExtendedProfile,
  getOnboardingDraft,
} from '@/src/services/businessStore';
import { fetchBusinessRedemptionMetrics } from '@/src/services/reward/rewardHistoryService';
import { fetchBusinessPromotionMetrics } from '@/src/services/promotion/promotionService';
import { formatPhp } from '@/src/services/promotion/discountCalculator';
import type { BusinessRedemptionMetrics } from '@/src/types/reward';
import type { BusinessPromotionMetrics } from '@/src/types/promotion';

export function BusinessDashboardPage() {
  const { user, business, error } = useAuth();
  const { selectedBranch, authorizedBranches } = useBranchContext();
  const db = useLocalDb();
  const adminStore = useAdminStore();
  const bStore = useBusinessStore();
  const [redemptionMetrics, setRedemptionMetrics] = useState<BusinessRedemptionMetrics | null>(null);
  const [promoMetrics, setPromoMetrics] = useState<BusinessPromotionMetrics | null>(null);

  useDocumentMeta({
    title: 'Business Dashboard | SulitNgani',
    description: 'Manage your business profile, branches, staff, permissions, and subscription.',
    noIndex: true,
  });

  useEffect(() => {
    if (!user?.id || !business?.id) {
      setRedemptionMetrics(null);
      setPromoMetrics(null);
      return;
    }
    void fetchBusinessRedemptionMetrics({
      actorId: user.id,
      businessId: business.id,
      branchId: selectedBranch?.id,
    })
      .then(setRedemptionMetrics)
      .catch(() => setRedemptionMetrics(null));

    void fetchBusinessPromotionMetrics({
      actorId: user.id,
      businessId: business.id,
      branchId: selectedBranch?.id,
    })
      .then(setPromoMetrics)
      .catch(() => setPromoMetrics(null));
  }, [user?.id, business?.id, selectedBranch?.id, db]);

  const verification = business
    ? getLatestVerificationForBusiness(adminStore, business.id, business.status, business.created_at)
    : null;
  const planInfo = business ? getActivePlanAndLimits(business.id) : null;
  const extProfile = business ? getBusinessExtendedProfile(bStore, business.id) : null;
  const draft = business ? getOnboardingDraft(bStore, business.id) : null;

  const totalBranches = authorizedBranches.length;
  const activeBranches = authorizedBranches.filter((b) => b.meta.status === 'active').length;

  const scopedStaff = business
    ? bStore.staff_records.filter((s) => {
        if (s.business_id !== business.id) return false;
        if (selectedBranch) return s.assigned_branch_ids.includes(selectedBranch.id);
        return true;
      })
    : [];
  const totalStaff = scopedStaff.length;
  const activeStaff = scopedStaff.filter((s) => s.status === 'active').length;

  const pendingInvitations = business
    ? bStore.invitations.filter(
        (i) =>
          i.business_id === business.id &&
          i.status === 'pending' &&
          new Date(i.expires_at).getTime() > Date.now() &&
          (!selectedBranch || i.branch_id === selectedBranch.id)
      ).length
    : 0;

  const profileCompletion =
    business && extProfile
      ? calculateProfileCompletion(business, extProfile, totalBranches)
      : 0;

  const recentActivity = business
    ? bStore.activity_logs
        .filter((l) => l.business_id === business.id && (!selectedBranch || l.branch_id === selectedBranch.id))
        .slice(0, 6)
    : [];

  const todayManila = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <BusinessDashboardLayout breadcrumbs={[{ label: 'Business' }, { label: 'Dashboard' }]}>
      <div className="space-y-6">
        {error && <ErrorState description={error} />}

        {!business ? (
          <EmptyState
            icon={<Store className="w-6 h-6" aria-hidden="true" />}
            title="Business profile setup incomplete"
            description="Complete onboarding to link your business profile."
            action={
              <Link to="/business/onboarding">
                <Button variant="primary" size="sm">Start Onboarding</Button>
              </Link>
            }
          />
        ) : (
          <>
            {/* Welcome & Business Identity Header */}
            <Card className="p-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <Avatar name={business.business_name} src={business.logo_url} size="xl" />
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
                      Welcome to your SulitNgani Business Dashboard!
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0] truncate">
                      {business.business_name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <BusinessStatusBadge
                        status={business.status}
                        verificationStatus={verification?.status}
                      />
                      {planInfo && (
                        <SubscriptionBadge planName={planInfo.plan.name} status={planInfo.status} />
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                      {selectedBranch ? `Viewing branch: ${selectedBranch.branch_name}` : 'Viewing: All authorized branches'}
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span>{todayManila}</span>
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link to="/business/branches/new">
                    <Button variant="primary" size="sm" leftIcon={<Building2 className="w-4 h-4" />}>
                      Add Branch
                    </Button>
                  </Link>
                  <Link to="/business/staff/invitations">
                    <Button variant="outline" size="sm" leftIcon={<Mail className="w-4 h-4" />}>
                      Invite Staff
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>

            {/* Status Banners synced with Super Admin */}
            {business.status === 'suspended' && (
              <Card className="border-[#DC2626]/40 bg-[#FEF2F2] dark:border-[#991B1B]/60 dark:bg-[#2A1414] space-y-1">
                <CardTitle className="text-[#991B1B] dark:text-[#FCA5A5]">
                  Business Suspended
                </CardTitle>
                <CardDescription className="text-[#7F1D1D] dark:text-[#FECACA]">
                  Restricted operations (creating branches, inviting staff, and editing settings) are temporarily disabled.
                  {verification?.note ? ` Reason: ${verification.note}` : ''}
                </CardDescription>
              </Card>
            )}

            {business.status !== 'suspended' && verification?.status === 'correction_requested' && (
              <Card className="border-[#F59E0B]/50 bg-[#FFFBEB] dark:border-[#B45309]/60 dark:bg-[#261D0D] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-[#92400E] dark:text-[#FDE68A]">
                    Corrections Requested by Admin
                  </CardTitle>
                  <CardDescription className="text-[#78350F] dark:text-[#FEF3C7]/90">
                    {verification.note || 'Please update your business details and resubmit for review.'}
                  </CardDescription>
                </div>
                <Link to="/business/onboarding" className="shrink-0">
                  <Button variant="outline" size="sm">Update &amp; Resubmit</Button>
                </Link>
              </Card>
            )}

            {business.status !== 'suspended' && verification?.status === 'rejected' && (
              <Card className="border-[#DC2626]/40 bg-[#FEF2F2] dark:border-[#991B1B]/60 dark:bg-[#2A1414] space-y-1">
                <CardTitle className="text-[#991B1B] dark:text-[#FCA5A5]">
                  Verification Rejected
                </CardTitle>
                <CardDescription className="text-[#7F1D1D] dark:text-[#FECACA]">
                  {verification.note || 'Please review your profile information and contact support.'}
                </CardDescription>
              </Card>
            )}

            {!draft?.completed && business.status === 'pending' && (
              <Card className="border-[#087F5B]/35 bg-[#D1FAE5]/25 dark:border-[#34D399]/30 dark:bg-[#132920] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <CardTitle className="text-[#064E3B] dark:text-[#A7F3D0]">
                    Complete Your Business Onboarding
                  </CardTitle>
                  <CardDescription>
                    Finish setting up your contact details, operating hours, and main branch to submit for Super Admin verification.
                  </CardDescription>
                </div>
                <Link to="/business/onboarding" className="shrink-0">
                  <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Resume Onboarding
                  </Button>
                </Link>
              </Card>
            )}

            {/* 8 Real KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Total Branches</span>
                  <Building2 className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {totalBranches}
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Active Branches</span>
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {activeBranches}
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Total Staff</span>
                  <Users className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {totalStaff}
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Active Staff</span>
                  <UserCheck className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {activeStaff}
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Pending Invitations</span>
                  <Mail className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                  {pendingInvitations}
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Profile Completion</span>
                  <ClipboardCheck className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" />
                </div>
                <p className="text-3xl font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
                  {profileCompletion}%
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Current Subscription</span>
                  <CreditCard className="w-4 h-4 text-[#B45309] dark:text-[#F5B942]" />
                </div>
                <p className="text-xl font-bold text-[#14251F] dark:text-[#EDF4F0] truncate">
                  {planInfo?.plan?.name || business.subscription_plan}
                </p>
                <p className="text-[11px] capitalize text-[#64748B] dark:text-[#94ABA0]">
                  {planInfo?.status || 'trial'}
                </p>
              </Card>

              <Card className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                  <span>Business Status</span>
                  <ShieldCheck className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" />
                </div>
                <div className="pt-1">
                  <BusinessStatusBadge
                    status={business.status}
                    verificationStatus={verification?.status}
                  />
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                  Joined {formatManilaDate(business.created_at)}
                </p>
              </Card>
            </div>

            {/* Phase 7: Rewards Redemption Summary */}
            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Rewards Redemption</CardTitle>
                  <CardDescription>
                    Real-time verified reward counts{selectedBranch ? ` for ${selectedBranch.branch_name}` : ' across authorized branches'}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/business/rewards/redeem">
                    <Button variant="primary" size="sm" leftIcon={<QrCode className="w-4 h-4" />}>
                      Redeem Reward
                    </Button>
                  </Link>
                  <Link to="/business/rewards/redemptions">
                    <Button variant="outline" size="sm" leftIcon={<Gift className="w-4 h-4" />}>
                      View History
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  {
                    label: 'Available Rewards',
                    value: redemptionMetrics?.available_rewards ?? 0,
                    icon: Gift,
                    tone: 'text-[#B45309] dark:text-[#FBBF24]',
                  },
                  {
                    label: 'Redeemed Today',
                    value: redemptionMetrics?.redemptions_today ?? 0,
                    icon: CheckCircle2,
                    tone: 'text-[#087F5B] dark:text-[#34D399]',
                  },
                  {
                    label: 'This Month',
                    value: redemptionMetrics?.redemptions_this_month ?? 0,
                    icon: CheckCircle2,
                    tone: 'text-[#087F5B] dark:text-[#34D399]',
                  },
                  {
                    label: 'Total Redeemed',
                    value: redemptionMetrics?.total_redeemed ?? 0,
                    icon: CheckCircle2,
                    tone: 'text-[#14251F] dark:text-[#EDF4F0]',
                  },
                  {
                    label: 'Reversed',
                    value: redemptionMetrics?.reversed_redemptions ?? 0,
                    icon: RotateCcw,
                    tone: 'text-[#DC2626] dark:text-[#F87171]',
                  },
                ].map((stat) => {
                  const StatIcon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="rounded-[14px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] p-4 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                        <span>{stat.label}</span>
                        <StatIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      </div>
                      <p className={`text-2xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</p>
                    </div>
                  );
                })}
              </div>
              {redemptionMetrics && redemptionMetrics.branch_totals.length > 0 && (
                <div className="pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A] space-y-2">
                  <p className="text-xs font-semibold text-[#64748B] dark:text-[#94ABA0]">
                    Branch-Level Totals
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {redemptionMetrics.branch_totals.map((bt) => (
                      <div
                        key={bt.branch_id}
                        className="rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 py-1.5 text-xs flex items-center gap-2"
                      >
                        <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                          {bt.branch_name}
                        </span>
                        <span className="tabular-nums font-bold text-[#087F5B] dark:text-[#34D399]">
                          {bt.redeemed_count} redeemed
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Phase 8: Promotions, Coupons & Referrals Summary */}
            <Card className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle>Promotions &amp; Coupons</CardTitle>
                  <CardDescription>
                    Live promotional campaign performance and referral tracking
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/business/coupons/redeem">
                    <Button variant="primary" size="sm" leftIcon={<Ticket className="w-4 h-4" />}>
                      Redeem Coupon
                    </Button>
                  </Link>
                  <Link to="/business/promotions">
                    <Button variant="outline" size="sm" leftIcon={<Tag className="w-4 h-4" />}>
                      Manage Promotions
                    </Button>
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    label: 'Active Promotions',
                    value: String(promoMetrics?.active_promotions ?? 0),
                    icon: Tag,
                    tone: 'text-[#087F5B] dark:text-[#34D399]',
                  },
                  {
                    label: 'Coupons Claimed',
                    value: String(promoMetrics?.total_coupons_claimed ?? 0),
                    icon: Ticket,
                    tone: 'text-[#B45309] dark:text-[#FBBF24]',
                  },
                  {
                    label: 'Discounts Recorded',
                    value: formatPhp(promoMetrics?.total_discounts_recorded ?? 0),
                    icon: CheckCircle2,
                    tone: 'text-[#14251F] dark:text-[#EDF4F0]',
                  },
                  {
                    label: 'Referral Rewards',
                    value: String(promoMetrics?.referral_rewards_issued ?? 0),
                    icon: Share2,
                    tone: 'text-[#087F5B] dark:text-[#34D399]',
                  },
                ].map((stat) => {
                  const StatIcon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="rounded-[14px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] p-4 space-y-1"
                    >
                      <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94ABA0]">
                        <span>{stat.label}</span>
                        <StatIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      </div>
                      <p className={`text-xl font-bold tabular-nums ${stat.tone}`}>{stat.value}</p>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Plan Usage & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {planInfo && (
                <Card className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle>Subscription Usage</CardTitle>
                      <CardDescription>{planInfo.plan.name} plan quotas</CardDescription>
                    </div>
                    <Link
                      to="/business/subscription"
                      className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline shrink-0"
                    >
                      Details
                    </Link>
                  </div>
                  <div className="space-y-4">
                    <PlanUsageIndicator
                      label="Branches"
                      used={planInfo.branchesUsed}
                      limit={planInfo.plan.max_branches}
                    />
                    <PlanUsageIndicator
                      label="Staff Seats (incl. pending invites)"
                      used={planInfo.staffUsed + planInfo.pendingInvitesCount}
                      limit={planInfo.plan.max_staff}
                    />
                    <PlanUsageIndicator
                      label="Loyalty Campaigns (Phase 4)"
                      used={db.loyalty_programs.filter((p) => p.business_id === business.id).length}
                      limit={planInfo.plan.max_campaigns}
                    />
                  </div>
                </Card>
              )}

              <Card className="lg:col-span-2 p-0 overflow-hidden">
                <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830] flex items-center justify-between">
                  <div>
                    <CardTitle>Recent Business Activity</CardTitle>
                    <CardDescription>Real actions logged in Asia/Manila time</CardDescription>
                  </div>
                  <Link
                    to="/business/activity"
                    className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline"
                  >
                    View All
                  </Link>
                </div>
                {recentActivity.length === 0 ? (
                  <div className="p-6">
                    <p className="text-sm text-[#64748B] dark:text-[#94ABA0] text-center py-6">
                      No operational activity recorded yet. Create a branch, update your profile, or invite staff to begin.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                    {recentActivity.map((log) => (
                      <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-[#14251F] dark:text-[#EDF4F0] truncate">
                            {log.description}
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                            {log.actor_name}
                            {log.branch_name ? ` · ${log.branch_name}` : ''}
                          </p>
                        </div>
                        <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums shrink-0">
                          {formatManilaDateTime(log.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </BusinessDashboardLayout>
  );
}
