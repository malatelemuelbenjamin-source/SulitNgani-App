import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  PauseCircle,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import type {
  SubscriptionRecordStatus,
  VerificationStatus,
} from '@/src/types/database';

export function VerificationBadge({
  status,
  className,
}: {
  status: VerificationStatus;
  className?: string;
}) {
  const map: Record<
    VerificationStatus,
    { label: string; icon: typeof Clock; cls: string }
  > = {
    pending_review: {
      label: 'Pending Review',
      icon: Clock,
      cls: 'text-[#B45309] dark:text-[#FBBF24]',
    },
    approved: {
      label: 'Platform Verified',
      icon: BadgeCheck,
      cls: 'text-[#15803D] dark:text-[#4ADE80]',
    },
    rejected: {
      label: 'Rejected',
      icon: XCircle,
      cls: 'text-[#DC2626] dark:text-[#F87171]',
    },
    correction_requested: {
      label: 'Correction Requested',
      icon: AlertCircle,
      cls: 'text-[#D97706] dark:text-[#FBBF24]',
    },
  };
  const cfg = map[status];
  const Icon = cfg.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', cfg.cls, className)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function SubscriptionStatusBadge({
  status,
  className,
}: {
  status: SubscriptionRecordStatus;
  className?: string;
}) {
  const map: Record<
    SubscriptionRecordStatus,
    { label: string; icon: typeof Clock; cls: string }
  > = {
    trial: {
      label: 'Trial',
      icon: Clock,
      cls: 'text-[#087F5B] dark:text-[#34D399]',
    },
    active: {
      label: 'Active',
      icon: CheckCircle2,
      cls: 'text-[#15803D] dark:text-[#4ADE80]',
    },
    expired: {
      label: 'Expired',
      icon: AlertCircle,
      cls: 'text-[#B45309] dark:text-[#FBBF24]',
    },
    cancelled: {
      label: 'Cancelled',
      icon: XCircle,
      cls: 'text-[#64748B] dark:text-[#94ABA0]',
    },
    suspended: {
      label: 'Suspended',
      icon: PauseCircle,
      cls: 'text-[#DC2626] dark:text-[#F87171]',
    },
  };
  const cfg = map[status];
  const Icon = cfg.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', cfg.cls, className)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function AccountStatusBadge({
  status,
  className,
}: {
  status: 'active' | 'suspended';
  className?: string;
}) {
  if (status === 'suspended') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#F87171] whitespace-nowrap', className)}>
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Suspended</span>
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] whitespace-nowrap', className)}>
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Active</span>
    </span>
  );
}

export function formatActionLabel(action: string): string {
  return action
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatCurrencyPhp(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function downloadCsvFile(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const escape = (value: string | number | null | undefined) => {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
