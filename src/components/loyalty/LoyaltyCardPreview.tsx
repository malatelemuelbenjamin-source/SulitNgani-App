import { useState } from 'react';
import { Award, Store } from 'lucide-react';
import { cn, sanitizeImageUrl } from '@/src/lib/utilities/helpers';
import { formatManilaDateRange, formatPhp } from '@/src/services/loyalty/loyaltyValidationService';
import { StampGridPreview } from '@/src/components/loyalty/StampGridPreview';
import type {
  LoyaltyCardDesign,
  RewardConfiguration,
  StampConfiguration,
} from '@/src/types/loyalty';

export type PreviewSimulationMode = 'empty' | 'partial' | 'completed';

export function resolveRewardPreviewSummary(reward: RewardConfiguration): string {
  if (reward.reward_name.trim()) return reward.reward_name.trim();
  if (reward.reward_type === 'fixed_discount' && reward.discount_amount_php) {
    return `${formatPhp(reward.discount_amount_php)} off`;
  }
  if (reward.reward_type === 'percentage_discount' && reward.discount_percentage) {
    return `${reward.discount_percentage}% off${
      reward.max_discount_amount_php ? ` (up to ${formatPhp(reward.max_discount_amount_php)})` : ''
    }`;
  }
  if (reward.product_or_service_details.trim()) {
    return reward.product_or_service_details.trim();
  }
  return 'Reward description';
}

export function LoyaltyCardPreview({
  businessName,
  businessLogoUrl,
  campaignName,
  design,
  stamp,
  reward,
  startsAt,
  endsAt,
  noExpiration,
  mode: controlledMode,
  onModeChange,
  showModeControls = true,
  compact = false,
  collectedStampsOverride,
  statusLabel,
  footerNote,
  className,
}: {
  businessName: string;
  businessLogoUrl?: string | null;
  campaignName: string;
  design: LoyaltyCardDesign;
  stamp: StampConfiguration;
  reward: RewardConfiguration;
  startsAt?: string | null;
  endsAt?: string | null;
  noExpiration?: boolean;
  mode?: PreviewSimulationMode;
  onModeChange?: (mode: PreviewSimulationMode) => void;
  showModeControls?: boolean;
  compact?: boolean;
  collectedStampsOverride?: number;
  statusLabel?: string;
  footerNote?: string;
  className?: string;
}) {
  const [internalMode, setInternalMode] = useState<PreviewSimulationMode>('partial');
  const activeMode = controlledMode ?? internalMode;
  const setMode = (next: PreviewSimulationMode) => {
    setInternalMode(next);
    onModeChange?.(next);
  };

  const totalStamps = Math.max(1, stamp.stamp_count);
  const isRealProgress = typeof collectedStampsOverride === 'number';
  const simulatedStamps = isRealProgress
    ? Math.max(0, Math.min(totalStamps, Math.floor(collectedStampsOverride)))
    : activeMode === 'empty'
      ? 0
      : activeMode === 'completed'
        ? totalStamps
        : Math.max(1, Math.min(totalStamps - 1, Math.floor(totalStamps * 0.4)));

  const effectiveLogo = sanitizeImageUrl(
    design.campaign_logo_url || (design.use_business_logo ? businessLogoUrl : null)
  );

  const radiusClass =
    design.corner_radius === 'sm'
      ? 'rounded-[10px]'
      : design.corner_radius === 'md'
        ? 'rounded-[16px]'
        : design.corner_radius === 'xl'
          ? 'rounded-[28px]'
          : 'rounded-[22px]';

  const cardBackgroundStyle: React.CSSProperties = {
    borderColor: design.border_color,
    color: design.text_color,
    ...(design.background_style === 'gradient'
      ? {
          backgroundImage: `linear-gradient(145deg, ${design.background_color} 0%, ${design.secondary_color} 100%)`,
        }
      : design.background_style === 'pattern'
        ? {
            backgroundColor: design.background_color,
            backgroundImage: `radial-gradient(${design.accent_color}24 1px, transparent 1px)`,
            backgroundSize: '14px 14px',
          }
        : {
            backgroundColor: design.background_color,
          }),
  };

  const stampAreaStyle: React.CSSProperties =
    design.stamp_area_appearance === 'surface'
      ? { backgroundColor: 'rgba(255,255,255,0.9)', color: '#14251F' }
      : design.stamp_area_appearance === 'bordered'
        ? { border: `1px solid ${design.border_color}`, backgroundColor: 'transparent' }
        : design.stamp_area_appearance === 'tinted'
          ? { backgroundColor: 'rgba(0,0,0,0.16)' }
          : { backgroundColor: 'transparent' };

  const progressPct = Math.round((simulatedStamps / totalStamps) * 100);
  const rewardText = resolveRewardPreviewSummary(reward);

  const headerAlign =
    design.logo_placement === 'center'
      ? 'flex-col items-center text-center'
      : design.logo_placement === 'right'
        ? 'flex-row-reverse items-center justify-between text-right'
        : 'flex-row items-center text-left';

  return (
    <div className={cn('space-y-3', className)}>
      {showModeControls && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94ABA0]">
            Simulated preview (does not create real stamps)
          </span>
          <div
            role="tablist"
            aria-label="Preview simulation mode"
            className="inline-flex items-center p-0.5 rounded-[10px] bg-[#E9EFEC] dark:bg-[#192B24] border border-[#DCE4DF] dark:border-[#233830]"
          >
            {(
              [
                { id: 'empty', label: 'Empty' },
                { id: 'partial', label: 'Partial' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={activeMode === opt.id}
                onClick={() => setMode(opt.id)}
                className={cn(
                  'px-2.5 py-1 text-[11px] font-semibold rounded-[8px] transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  activeMode === opt.id
                    ? 'bg-white dark:bg-[#111E19] text-[#14251F] dark:text-[#EDF4F0] shadow-xs'
                    : 'text-[#64748B] dark:text-[#94ABA0] hover:text-[#14251F] dark:hover:text-[#EDF4F0]'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Card Surface */}
      <div
        style={cardBackgroundStyle}
        className={cn(
          'border shadow-md transition-colors duration-200 motion-reduce:transition-none overflow-hidden',
          radiusClass,
          compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
        )}
      >
        {/* Brand & Header */}
        <div className={cn('flex gap-3', headerAlign)}>
          <div
            className={cn(
              'shrink-0 rounded-[12px] flex items-center justify-center overflow-hidden border border-white/25 bg-white/15',
              compact ? 'w-9 h-9' : 'w-11 h-11'
            )}
          >
            {effectiveLogo ? (
              <img
                src={effectiveLogo}
                alt={businessName || 'Business logo'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className={compact ? 'w-4 h-4 opacity-90' : 'w-5 h-5 opacity-90'} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className={cn('font-bold tracking-tight truncate', compact ? 'text-xs opacity-90' : 'text-sm opacity-90')}>
              {businessName || 'Your Business'}
            </p>
            <h3 className={cn('font-bold tracking-tight leading-tight truncate', compact ? 'text-sm' : 'text-lg')}>
              {design.card_title || campaignName || 'Digital Loyalty Card'}
            </h3>
            {!compact && (design.card_subtitle || campaignName) && (
              <p className="text-xs opacity-80 truncate mt-0.5">
                {design.card_subtitle || campaignName}
              </p>
            )}
          </div>
        </div>

        {/* Stamp Grid Container */}
        <div
          style={stampAreaStyle}
          className={cn('rounded-[14px]', compact ? 'p-2.5' : 'p-3.5')}
        >
          <StampGridPreview
            config={stamp}
            collectedCount={simulatedStamps}
            businessLogoUrl={effectiveLogo}
            compact={compact}
          />
        </div>

        {/* Progress & Reward */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="tabular-nums">
              {simulatedStamps} / {totalStamps} Stamps
            </span>
            <span
              className="tabular-nums opacity-90"
              style={{ color: design.accent_color }}
            >
              {isRealProgress
                ? statusLabel || `${progressPct}% completed`
                : activeMode === 'completed'
                  ? 'Reward Ready (Simulated)'
                  : `${progressPct}%`}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-black/20 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
              style={{
                width: `${progressPct}%`,
                backgroundColor: design.accent_color,
              }}
            />
          </div>

          <div className="pt-1 flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Award
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: design.accent_color }}
                aria-hidden="true"
              />
              <p className={cn('font-semibold truncate', compact ? 'text-[11px]' : 'text-xs')}>
                {design.reward_label || 'Reward'}: {rewardText}
              </p>
            </div>
          </div>

          {!compact && (
            <div className="pt-2 border-t border-current/15 flex flex-wrap items-center justify-between gap-2 text-[10px] opacity-80">
              <span>{formatManilaDateRange(startsAt ?? null, endsAt ?? null, Boolean(noExpiration))}</span>
              <span className="font-semibold">{footerNote || 'Ang Bawat Bili, May Reward!'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
