import { Award } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';

export function StampProgressIndicator({
  collected,
  required,
  className,
}: {
  collected: number;
  required: number;
  className?: string;
}) {
  const safeReq = Math.max(1, required);
  const safeCol = Math.max(0, Math.min(safeReq, collected));
  const pct = Math.round((safeCol / safeReq) * 100);
  const completed = safeCol >= safeReq;

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <p
          className={cn(
            'text-xl font-bold tabular-nums',
            completed
              ? 'text-[#B45309] dark:text-[#FBBF24]'
              : 'text-[#087F5B] dark:text-[#34D399]'
          )}
        >
          {safeCol} / {safeReq} stamps
        </p>
        <span className="text-xs font-semibold tabular-nums text-[#64748B] dark:text-[#94ABA0]">
          {pct}% completed
        </span>
      </div>

      <div className="h-2.5 rounded-full bg-[#E8EFEA] dark:bg-[#1D3129] overflow-hidden">
        <div
          className={cn(
            'h-full transition-all duration-300 motion-reduce:transition-none rounded-full',
            completed ? 'bg-[#F5B942]' : 'bg-[#087F5B] dark:bg-[#34D399]'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>

      {completed && (
        <div className="rounded-[12px] border border-[#FCD34D] bg-[#FFFBEB] dark:border-[#78350F] dark:bg-[#2A1F0C] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#92400E] dark:text-[#FCD34D]">
          <Award className="w-4 h-4 shrink-0 text-[#F5B942]" aria-hidden="true" />
          <span>Stamp Card Completed! Reward redemption arrives in Phase 7.</span>
        </div>
      )}
    </div>
  );
}
