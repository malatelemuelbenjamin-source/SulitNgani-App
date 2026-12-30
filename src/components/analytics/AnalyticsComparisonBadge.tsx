import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { KpiComparison } from '@/src/types/analytics';
import { cn } from '@/src/lib/utilities/helpers';

export function AnalyticsComparisonBadge({
  comparison,
  className,
}: {
  comparison: KpiComparison;
  className?: string;
}) {
  if (comparison.direction === 'no_baseline') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-[#94ABA0]',
          className
        )}
      >
        <Minus className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>No previous baseline</span>
      </span>
    );
  }

  const colorClasses =
    comparison.sentiment === 'positive'
      ? 'text-[#065F46] dark:text-[#34D399]'
      : comparison.sentiment === 'negative'
        ? 'text-[#B91C1C] dark:text-[#F87171]'
        : 'text-[#475569] dark:text-[#A9BCB3]';

  const Icon =
    comparison.direction === 'up'
      ? ArrowUpRight
      : comparison.direction === 'down'
        ? ArrowDownRight
        : Minus;

  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-semibold tabular-nums', colorClasses, className)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{comparison.label}</span>
    </span>
  );
}
