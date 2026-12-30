import React from 'react';
import { Archive, CheckCircle2, Clock, PauseCircle } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import type { CustomerWalletStatus } from '@/src/types/customer';

export function WalletStatusBadge({ status }: { status: CustomerWalletStatus }) {
  const config =
    status === 'active'
      ? {
          icon: CheckCircle2,
          label: 'Active',
          cls: 'text-[#087F5B] dark:text-[#34D399]',
        }
      : status === 'expired'
        ? {
            icon: Clock,
            label: 'Expired',
            cls: 'text-[#B45309] dark:text-[#FBBF24]',
          }
        : status === 'archived'
          ? {
              icon: Archive,
              label: 'Archived',
              cls: 'text-[#64748B] dark:text-[#94ABA0]',
            }
          : {
              icon: PauseCircle,
              label: 'Unavailable',
              cls: 'text-[#DC2626] dark:text-[#F87171]',
            };

  const Icon = config.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', config.cls)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

export function CustomerEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[20px] border border-dashed border-[#CBD7D0] dark:border-[#2B4339] bg-white dark:bg-[#111E19] px-6 py-12 text-center space-y-4">
      <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5]/70 dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mx-auto">
        {icon}
      </div>
      <div className="max-w-md mx-auto space-y-1.5">
        <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">{title}</h3>
        <p className="text-sm text-[#64748B] dark:text-[#94ABA0] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-1 flex justify-center">{action}</div>}
    </div>
  );
}

export function CustomerLoadingSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-5 space-y-4 animate-pulse"
        >
          <div className="h-32 rounded-[14px] bg-[#E8EFEA] dark:bg-[#1B2F27]" />
          <div className="space-y-2">
            <div className="h-4 w-2/3 rounded bg-[#E8EFEA] dark:bg-[#1B2F27]" />
            <div className="h-3 w-1/2 rounded bg-[#EEF3F0] dark:bg-[#172821]" />
          </div>
        </div>
      ))}
    </div>
  );
}
