import { Info } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import type { FunnelStage } from '@/src/types/analytics';
import { formatNumber, formatPct } from '@/src/services/analytics/analyticsService';

export function AnalyticsFunnel({
  title,
  description,
  stages,
  cohortNote,
}: {
  title: string;
  description?: string;
  stages: FunnelStage[];
  cohortNote?: string;
}) {
  const maxCount = Math.max(1, ...stages.map((s) => s.count));
  const allZero = stages.every((s) => s.count === 0);

  return (
    <Card className="space-y-4 print:break-inside-avoid print:shadow-none">
      <CardHeader className="mb-0">
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>

      {allZero ? (
        <div className="py-10 text-center border border-dashed border-[#E2E8E4] dark:border-[#233830] rounded-[12px]">
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            No cohort activity recorded yet to populate this funnel.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {stages.map((stage, idx) => {
            const widthPct = Math.max(stage.count > 0 ? 6 : 0, Math.round((stage.count / maxCount) * 100));
            return (
              <div key={stage.stageKey} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#064E3B] dark:text-[#A7F3D0] font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      {stage.label}
                    </span>
                    <span
                      title={stage.tooltip}
                      aria-label={stage.tooltip}
                      className="text-[#64748B]/70 cursor-help print:hidden"
                    >
                      <Info className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      {formatNumber(stage.count)} {stage.unitLabel}
                    </span>
                    {idx > 0 && (
                      <span className="text-[#065F46] dark:text-[#34D399] font-semibold">
                        {stage.conversionFromPreviousPct === null
                          ? '—'
                          : `${formatPct(stage.conversionFromPreviousPct)} step`}
                      </span>
                    )}
                    {idx > 0 && stage.dropOffCount > 0 && (
                      <span className="text-[#64748B] dark:text-[#94ABA0]">
                        -{formatNumber(stage.dropOffCount)} drop-off
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-3 rounded-full bg-[#EEF2EF] dark:bg-[#1B2F27] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#087F5B] dark:bg-[#34D399]"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {cohortNote && (
        <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
          {cohortNote}
        </p>
      )}
    </Card>
  );
}
