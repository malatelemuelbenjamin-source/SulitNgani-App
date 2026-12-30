import {
  AlertCircle,
  Archive,
  Ban,
  CheckCircle2,
  Clock,
  FileEdit,
  Hourglass,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  PaymentStatus,
  SubscriptionPlanStatus,
  SubscriptionStatus,
} from '@/src/types/billing';

export function SubscriptionStatusBadge({ status }: { status: SubscriptionStatus | 'NONE' }) {
  const styles: Record<
    SubscriptionStatus | 'NONE',
    { label: string; cls: string; icon: typeof CheckCircle2 }
  > = {
    TRIAL: {
      label: 'Free Trial',
      cls: 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE] dark:bg-[#172554] dark:text-[#93C5FD] dark:border-[#1E3A8A]',
      icon: Sparkles,
    },
    ACTIVE: {
      label: 'Active',
      cls: 'bg-[#D1FAE5] text-[#064E3B] border-[#A7F3D0] dark:bg-[#133326] dark:text-[#6EE7B7] dark:border-[#1F4E3B]',
      icon: CheckCircle2,
    },
    PENDING_PAYMENT: {
      label: 'Pending Payment',
      cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] dark:bg-[#3A280A] dark:text-[#FCD34D] dark:border-[#5C4410]',
      icon: Hourglass,
    },
    GRACE_PERIOD: {
      label: 'Grace Period',
      cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#FED7AA] dark:bg-[#3B1D0A] dark:text-[#FDBA74] dark:border-[#5C2E10]',
      icon: AlertCircle,
    },
    EXPIRED: {
      label: 'Expired',
      cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA] dark:bg-[#3B1515] dark:text-[#FCA5A5] dark:border-[#5C2020]',
      icon: Clock,
    },
    SUSPENDED: {
      label: 'Suspended',
      cls: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#FCA5A5] dark:bg-[#3A1212] dark:text-[#F87171] dark:border-[#5E1D1D]',
      icon: ShieldAlert,
    },
    CANCELLED: {
      label: 'Cancelled',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      icon: Ban,
    },
    NONE: {
      label: 'No Plan',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      icon: AlertCircle,
    },
  };

  const cfg = styles[status] || styles.NONE;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-[11px] font-bold tracking-wide whitespace-nowrap ${cfg.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<
    PaymentStatus,
    { label: string; cls: string; icon: typeof CheckCircle2 }
  > = {
    PENDING: {
      label: 'Pending',
      cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] dark:bg-[#3A280A] dark:text-[#FCD34D] dark:border-[#5C4410]',
      icon: Clock,
    },
    UNDER_REVIEW: {
      label: 'Under Review',
      cls: 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE] dark:bg-[#172554] dark:text-[#93C5FD] dark:border-[#1E3A8A]',
      icon: Hourglass,
    },
    APPROVED: {
      label: 'Approved',
      cls: 'bg-[#D1FAE5] text-[#064E3B] border-[#A7F3D0] dark:bg-[#133326] dark:text-[#6EE7B7] dark:border-[#1F4E3B]',
      icon: CheckCircle2,
    },
    REJECTED: {
      label: 'Rejected',
      cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA] dark:bg-[#3B1515] dark:text-[#FCA5A5] dark:border-[#5C2020]',
      icon: XCircle,
    },
    CANCELLED: {
      label: 'Cancelled',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      icon: Ban,
    },
  };
  const cfg = styles[status];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-[11px] font-bold tracking-wide whitespace-nowrap ${cfg.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function PlanStatusBadge({ status }: { status: SubscriptionPlanStatus }) {
  const styles: Record<
    SubscriptionPlanStatus,
    { label: string; cls: string; icon: typeof CheckCircle2 }
  > = {
    DRAFT: {
      label: 'Draft',
      cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] dark:bg-[#3A280A] dark:text-[#FCD34D] dark:border-[#5C4410]',
      icon: FileEdit,
    },
    PUBLISHED: {
      label: 'Published',
      cls: 'bg-[#D1FAE5] text-[#064E3B] border-[#A7F3D0] dark:bg-[#133326] dark:text-[#6EE7B7] dark:border-[#1F4E3B]',
      icon: CheckCircle2,
    },
    ARCHIVED: {
      label: 'Archived',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:border-[#334155]',
      icon: Archive,
    },
  };
  const cfg = styles[status];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[7px] border text-[11px] font-bold ${cfg.cls}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
