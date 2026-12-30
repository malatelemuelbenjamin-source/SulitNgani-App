import {
  Archive,
  CheckCircle2,
  Clock,
  PauseCircle,
  Sparkles,
  Tag,
  Ticket,
  XCircle,
} from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import type {
  CouponStatus,
  PromotionCampaignType,
  PromotionCustomerEligibility,
  PromotionStatus,
  ReferralQualificationRule,
  ReferralRewardKind,
  ReferralStatus,
} from '@/src/types/promotion';

export const PROMOTION_TYPE_LABELS: Record<PromotionCampaignType, string> = {
  percentage_discount: 'Percentage Discount',
  fixed_discount: 'Fixed Amount Discount',
  free_item: 'Free Item',
  buy_one_take_one: 'Buy 1, Get 1 Free',
  minimum_purchase: 'Minimum Purchase Offer',
  special_member: 'Special Member Coupon',
  limited_time: 'Limited-Time Promotion',
  referral_promotion: 'Referral Promotion',
};

export const ELIGIBILITY_LABELS: Record<PromotionCustomerEligibility, string> = {
  all_customers: 'All registered customers',
  existing_customers: 'Existing customers',
  new_customers: 'New customers only',
  loyalty_card_holders: 'Loyalty card holders',
  referral_participants: 'Referral participants',
};

export const QUALIFICATION_LABELS: Record<ReferralQualificationRule, string> = {
  new_registration: 'New customer registration',
  first_purchase: 'First eligible purchase',
  first_stamp: 'First verified stamp transaction',
};

export const REFERRAL_REWARD_LABELS: Record<ReferralRewardKind, string> = {
  digital_coupon: 'Digital Coupon',
  loyalty_reward: 'Loyalty Reward',
  promotional_discount: 'Promotional Discount',
};

export function PromotionStatusBadge({ status }: { status: PromotionStatus }) {
  const styles: Record<PromotionStatus, { cls: string; label: string; Icon: typeof Tag }> = {
    DRAFT: {
      cls: 'bg-[#F1F5F3] text-[#475569] border-[#CBD5E1] dark:bg-[#1B2B25] dark:text-[#A9BCB3] dark:border-[#2C423A]',
      label: 'Draft',
      Icon: Tag,
    },
    SCHEDULED: {
      cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-[#172554]/50 dark:text-[#93C5FD] dark:border-[#1E3A8A]',
      label: 'Scheduled',
      Icon: Clock,
    },
    ACTIVE: {
      cls: 'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7] dark:bg-[#113125] dark:text-[#6EE7B7] dark:border-[#1E5942]',
      label: 'Active',
      Icon: CheckCircle2,
    },
    PAUSED: {
      cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] dark:bg-[#3A280A] dark:text-[#FCD34D] dark:border-[#78350F]',
      label: 'Paused',
      Icon: PauseCircle,
    },
    EXPIRED: {
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      label: 'Expired',
      Icon: Clock,
    },
    SOLD_OUT: {
      cls: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] dark:bg-[#2A1414] dark:text-[#FCA5A5] dark:border-[#7F1D1D]',
      label: 'Sold Out',
      Icon: XCircle,
    },
    ARCHIVED: {
      cls: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#64748B] dark:border-[#334155]',
      label: 'Archived',
      Icon: Archive,
    },
  };
  const cfg = styles[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[8px] border px-2 py-0.5 text-[11px] font-bold tracking-tight',
        cfg.cls
      )}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function CouponStatusBadge({ status }: { status: CouponStatus }) {
  const styles: Record<CouponStatus, { cls: string; label: string; Icon: typeof Ticket }> = {
    AVAILABLE: {
      cls: 'bg-[#FFFBEB] text-[#92400E] border-[#F5B942] dark:bg-[#33250B] dark:text-[#F5B942] dark:border-[#78530E]',
      label: 'Available',
      Icon: Sparkles,
    },
    CLAIMED: {
      cls: 'bg-[#FFFBEB] text-[#92400E] border-[#F5B942] dark:bg-[#33250B] dark:text-[#F5B942] dark:border-[#78530E]',
      label: 'Ready to Use',
      Icon: Ticket,
    },
    REDEEMED: {
      cls: 'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7] dark:bg-[#113125] dark:text-[#6EE7B7] dark:border-[#1E5942]',
      label: 'Redeemed',
      Icon: CheckCircle2,
    },
    EXPIRED: {
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      label: 'Expired',
      Icon: Clock,
    },
    CANCELLED: {
      cls: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] dark:bg-[#2A1414] dark:text-[#FCA5A5] dark:border-[#7F1D1D]',
      label: 'Cancelled',
      Icon: XCircle,
    },
  };
  const cfg = styles[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[8px] border px-2 py-0.5 text-[11px] font-bold tracking-tight',
        cfg.cls
      )}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function ReferralStatusBadge({ status }: { status: ReferralStatus }) {
  const styles: Record<ReferralStatus, { cls: string; label: string; Icon: typeof Clock }> = {
    PENDING: {
      cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] dark:bg-[#3A280A] dark:text-[#FCD34D] dark:border-[#78350F]',
      label: 'Pending',
      Icon: Clock,
    },
    QUALIFIED: {
      cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-[#172554]/50 dark:text-[#93C5FD] dark:border-[#1E3A8A]',
      label: 'Qualified',
      Icon: CheckCircle2,
    },
    REWARDED: {
      cls: 'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7] dark:bg-[#113125] dark:text-[#6EE7B7] dark:border-[#1E5942]',
      label: 'Rewarded',
      Icon: Sparkles,
    },
    EXPIRED: {
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      label: 'Expired',
      Icon: Clock,
    },
    REJECTED: {
      cls: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] dark:bg-[#2A1414] dark:text-[#FCA5A5] dark:border-[#7F1D1D]',
      label: 'Rejected',
      Icon: XCircle,
    },
  };
  const cfg = styles[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[8px] border px-2 py-0.5 text-[11px] font-bold tracking-tight',
        cfg.cls
      )}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
