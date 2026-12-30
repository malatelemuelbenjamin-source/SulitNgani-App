import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import type { ResourceUsageItem } from '@/src/types/billing';
import { cn } from '@/src/lib/utilities/helpers';

export function ResourceUsageBar({
  item,
  showUpgradeLink = true,
}: {
  item: ResourceUsageItem;
  showUpgradeLink?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{item.label}</span>
        <span
          className={cn(
            'font-bold tabular-nums',
            item.overLimit || item.atLimit
              ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
              : 'text-[#475569] dark:text-[#CBD5E1]'
          )}
        >
          {item.used} / {item.limit}
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-[#E2E8E4] dark:bg-[#1E312A] overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            item.overLimit
              ? 'bg-[#DC2626]'
              : item.atLimit
                ? 'bg-[#D97706]'
                : 'bg-[#087F5B]'
          )}
          style={{ width: `${Math.min(100, item.percent)}%` }}
        />
      </div>
      {(item.atLimit || item.overLimit) && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#9A3412] dark:text-[#FDBA74]">
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {item.overLimit
              ? `Exceeds current limit by ${item.used - item.limit}. Existing records are preserved.`
              : 'Plan limit reached for new entries.'}
          </span>
          {showUpgradeLink && (
            <Link
              to="/business/subscription/plans"
              className="font-bold text-[#087F5B] dark:text-[#34D399] hover:underline whitespace-nowrap"
            >
              Upgrade Plan
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
