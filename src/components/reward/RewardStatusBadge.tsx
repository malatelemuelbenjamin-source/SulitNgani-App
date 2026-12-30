import { Ban, CheckCircle2, Clock, Gift, Lock, QrCode } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import type { RewardStatus } from '@/src/types/reward';

const STATUS_META: Record<
  RewardStatus,
  {
    label: string;
    icon: typeof Gift;
    className: string;
  }
> = {
  LOCKED: {
    label: 'Locked',
    icon: Lock,
    className:
      'bg-[#F1F5F3] text-[#475569] border-[#D8E1DC] dark:bg-[#192B24] dark:text-[#98ABA3] dark:border-[#2A4238]',
  },
  AVAILABLE: {
    label: 'Available',
    icon: Gift,
    className:
      'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7] dark:bg-[#133829] dark:text-[#6EE7B7] dark:border-[#1E5942]',
  },
  CLAIM_IN_PROGRESS: {
    label: 'Claim Active',
    icon: QrCode,
    className:
      'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] dark:bg-[#2F240D] dark:text-[#FBBF24] dark:border-[#78350F]',
  },
  REDEEMED: {
    label: 'Redeemed',
    icon: CheckCircle2,
    className:
      'bg-[#E6F4EE] text-[#087F5B] border-[#A7F3D0] dark:bg-[#122D23] dark:text-[#34D399] dark:border-[#1E4738]',
  },
  EXPIRED: {
    label: 'Expired',
    icon: Clock,
    className:
      'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] dark:bg-[#2A1414] dark:text-[#F87171] dark:border-[#7F1D1D]',
  },
  CANCELLED: {
    label: 'Cancelled',
    icon: Ban,
    className:
      'bg-[#F3F4F6] text-[#4B5563] border-[#D1D5DB] dark:bg-[#1F2937] dark:text-[#9CA3AF] dark:border-[#374151]',
  },
};

export function RewardStatusBadge({
  status,
  className,
}: {
  status: RewardStatus;
  className?: string;
}) {
  const meta = STATUS_META[status] ?? STATUS_META.LOCKED;
  const Icon = meta.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        meta.className,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
