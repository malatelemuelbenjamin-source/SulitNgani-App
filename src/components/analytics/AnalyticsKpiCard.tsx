import React from 'react';
import { Info } from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { AnalyticsComparisonBadge } from '@/src/components/analytics/AnalyticsComparisonBadge';
import type { KpiComparison } from '@/src/types/analytics';
import { cn } from '@/src/lib/utilities/helpers';

export interface AnalyticsKpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  comparison?: KpiComparison;
  previousFormatted?: string;
  icon?: React.ReactNode;
  tooltip?: string;
  loading?: boolean;
  className?: string;
}

export function AnalyticsKpiCard({
  title,
  value,
  subtitle,
  comparison,
  previousFormatted,
  icon,
  tooltip,
  loading = false,
  className,
}: AnalyticsKpiCardProps) {
  return (
    <Card
      className={cn(
        'p-5 flex flex-col justify-between gap-3 border-[#E2E8E4] dark:border-[#233830] print:break-inside-avoid print:shadow-none',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <p className="text-xs font-semibold text-[#64748B] dark:text-[#94ABA0] leading-snug">
            {title}
          </p>
          {tooltip && (
            <span
              title={tooltip}
              aria-label={tooltip}
              className="text-[#64748B]/70 hover:text-[#14251F] dark:text-[#7E968C] dark:hover:text-[#EDF4F0] cursor-help shrink-0 print:hidden"
            >
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          )}
        </div>
        {icon && (
          <div className="w-8 h-8 rounded-[10px] bg-[#D1FAE5]/60 dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center shrink-0 print:hidden">
            {icon}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 animate-pulse" aria-busy="true">
          <div className="h-8 w-24 rounded-md bg-[#E2E8E4] dark:bg-[#1E332B]" />
          <div className="h-4 w-32 rounded-md bg-[#EEF2EF] dark:bg-[#162721]" />
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
            {value}
          </p>
          {comparison && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <AnalyticsComparisonBadge comparison={comparison} />
              {previousFormatted && comparison.direction !== 'no_baseline' && (
                <span className="text-[11px] text-[#64748B] dark:text-[#94ABA0] tabular-nums">
                  vs {previousFormatted}
                </span>
              )}
            </div>
          )}
          {subtitle && (
            <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] leading-snug">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
