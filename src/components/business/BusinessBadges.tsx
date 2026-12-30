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
import { DAYS_OF_WEEK } from '@/src/services/businessStore';
import type {
  BusinessStatus,
  OperatingHourEntry,
  StaffAccountStatus,
  VerificationStatus,
} from '@/src/types/database';

export function formatManilaDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

export function formatManilaDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

export function BusinessStatusBadge({
  status,
  verificationStatus,
  className,
}: {
  status: BusinessStatus;
  verificationStatus?: VerificationStatus;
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
  if (verificationStatus === 'correction_requested') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706] dark:text-[#FBBF24] whitespace-nowrap', className)}>
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Correction Requested</span>
      </span>
    );
  }
  if (verificationStatus === 'rejected') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626] dark:text-[#F87171] whitespace-nowrap', className)}>
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Rejected</span>
      </span>
    );
  }
  if (status === 'active') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] whitespace-nowrap', className)}>
        <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Active · Platform Verified</span>
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24] whitespace-nowrap', className)}>
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Pending Verification</span>
    </span>
  );
}

export function SubscriptionBadge({
  planName,
  status,
  className,
}: {
  planName: string;
  status?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] dark:text-[#A7F3D0] whitespace-nowrap',
        className
      )}
    >
      <CheckCircle2 className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399] shrink-0" aria-hidden="true" />
      <span>
        {planName}
        {status ? ` · ${status.charAt(0).toUpperCase() + status.slice(1)}` : ''}
      </span>
    </span>
  );
}

export function StaffStatusBadge({ status }: { status: StaffAccountStatus }) {
  const cfg = {
    invited: { label: 'Invited', icon: Clock, cls: 'text-[#B45309] dark:text-[#FBBF24]' },
    active: { label: 'Active', icon: CheckCircle2, cls: 'text-[#15803D] dark:text-[#4ADE80]' },
    inactive: { label: 'Inactive', icon: PauseCircle, cls: 'text-[#64748B] dark:text-[#94ABA0]' },
    suspended: { label: 'Suspended', icon: ShieldAlert, cls: 'text-[#DC2626] dark:text-[#F87171]' },
  }[status];
  const Icon = cfg.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap', cfg.cls)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function PlanUsageIndicator({
  label,
  used,
  limit,
  helper,
}: {
  label: string;
  used: number;
  limit: number;
  helper?: string;
}) {
  const safeLimit = Math.max(1, limit);
  const pct = Math.min(100, Math.round((used / safeLimit) * 100));
  const atLimit = used >= limit;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">{label}</span>
        <span
          className={cn(
            'font-bold tabular-nums',
            atLimit ? 'text-[#DC2626] dark:text-[#F87171]' : 'text-[#087F5B] dark:text-[#34D399]'
          )}
        >
          {used} / {limit}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-[#E6ECE8] dark:bg-[#1E332B] overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all duration-300',
            atLimit ? 'bg-[#DC2626]' : pct >= 80 ? 'bg-[#D97706]' : 'bg-[#087F5B]'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      {helper && <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">{helper}</p>}
    </div>
  );
}

export function OperatingHoursEditor({
  hours,
  onChange,
  disabled = false,
}: {
  hours: OperatingHourEntry[];
  onChange: (next: OperatingHourEntry[]) => void;
  disabled?: boolean;
}) {
  const updateDay = (index: number, patch: Partial<OperatingHourEntry>) => {
    const next = hours.map((entry, idx) => (idx === index ? { ...entry, ...patch } : entry));
    onChange(next);
  };

  return (
    <div className="space-y-2">
      {DAYS_OF_WEEK.map(({ key, label }, idx) => {
        const entry =
          hours.find((h) => h.day_of_week === key) || {
            day_of_week: key,
            opening_time: '08:00',
            closing_time: '18:00',
            is_closed: false,
            is_24_hours: false,
          };
        const entryIndex = hours.findIndex((h) => h.day_of_week === key);
        const safeIdx = entryIndex >= 0 ? entryIndex : idx;

        return (
          <div
            key={key}
            className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 p-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18]"
          >
            <div className="sm:col-span-3 text-sm font-medium text-[#14251F] dark:text-[#EDF4F0]">
              {label}
            </div>
            <div className="sm:col-span-4 flex items-center gap-2">
              <input
                type="time"
                aria-label={`${label} opening time`}
                value={entry.opening_time}
                disabled={disabled || entry.is_closed || entry.is_24_hours}
                onChange={(e) => updateDay(safeIdx, { opening_time: e.target.value })}
                className="w-full h-8 px-2 rounded-[8px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#14231E] text-xs text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-40"
              />
              <span className="text-xs text-[#64748B]">–</span>
              <input
                type="time"
                aria-label={`${label} closing time`}
                value={entry.closing_time}
                disabled={disabled || entry.is_closed || entry.is_24_hours}
                onChange={(e) => updateDay(safeIdx, { closing_time: e.target.value })}
                className="w-full h-8 px-2 rounded-[8px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#14231E] text-xs text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-40"
              />
            </div>
            <div className="sm:col-span-5 flex items-center sm:justify-end gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#475569] dark:text-[#CBD5E1]">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={entry.is_24_hours}
                  onChange={(e) =>
                    updateDay(safeIdx, { is_24_hours: e.target.checked, is_closed: e.target.checked ? false : entry.is_closed })
                  }
                  className="accent-[#087F5B]"
                />
                <span>24 hrs</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#475569] dark:text-[#CBD5E1]">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={entry.is_closed}
                  onChange={(e) =>
                    updateDay(safeIdx, { is_closed: e.target.checked, is_24_hours: e.target.checked ? false : entry.is_24_hours })
                  }
                  className="accent-[#DC2626]"
                />
                <span>Closed</span>
              </label>
            </div>
          </div>
        );
      })}
    </div>
  );
}
