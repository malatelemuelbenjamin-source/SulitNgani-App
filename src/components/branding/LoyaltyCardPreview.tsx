import React, { useState } from 'react';
import { Coffee, Check, Gift, RotateCcw } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';

interface LoyaltyCardPreviewProps {
  compact?: boolean;
  interactive?: boolean;
  className?: string;
}

const TOTAL_STAMPS = 10;

/**
 * Original HTML/CSS/SVG digital loyalty card preview.
 * Explicitly labeled as an illustrative product preview — never represents real business data.
 */
export function LoyaltyCardPreview({
  compact = false,
  interactive = true,
  className,
}: LoyaltyCardPreviewProps) {
  const [stamps, setStamps] = useState(7);
  const progressPercent = Math.round((stamps / TOTAL_STAMPS) * 100);
  const rewardUnlocked = stamps >= TOTAL_STAMPS;

  const handleToggleStamp = (index: number) => {
    if (!interactive) return;
    const position = index + 1;
    setStamps((prev) => (position === prev ? prev - 1 : position));
  };

  return (
    <div className={cn('relative w-full max-w-[440px] mx-auto', className)}>
      {/* Subtle floating reward icon */}
      <div
        aria-hidden="true"
        className="hidden sm:flex items-center justify-center w-12 h-12 rounded-[14px] bg-[#F5B942] text-[#052E26] shadow-md absolute -top-5 -right-4 z-10 rotate-6"
      >
        <Gift className="w-6 h-6" strokeWidth={2.2} />
      </div>

      {/* Card body */}
      <div className="relative overflow-hidden rounded-[20px] bg-[#064E3B] text-white border border-[#087F5B]/40 shadow-[0_24px_60px_-20px_rgba(5,46,38,0.45)]">
        {/* Subtle geometric accent curve in SVG */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 180"
          className="pointer-events-none absolute -top-10 -right-14 w-72 h-40 opacity-20"
          fill="none"
        >
          <circle cx="290" cy="60" r="110" stroke="#D1FAE5" strokeWidth="1.5" strokeDasharray="5 6" />
          <circle cx="290" cy="60" r="76" stroke="#F5B942" strokeWidth="1.2" />
        </svg>

        <div className={cn('relative z-10', compact ? 'p-5' : 'p-6 sm:p-7')}>
          {/* Business identity placeholder row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-[12px] bg-[#D1FAE5]/15 border border-[#D1FAE5]/25 flex items-center justify-center shrink-0">
                <Coffee className="w-5 h-5 text-[#F5B942]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#D1FAE5]/80 tracking-wide">
                  Sample Business Card
                </p>
                <p className="text-base sm:text-lg font-bold tracking-tight truncate">
                  Your Business Name
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-lg font-bold tabular-nums leading-none text-[#F5B942]">
                {stamps}/{TOTAL_STAMPS}
              </p>
              <p className="text-[11px] text-[#D1FAE5]/75 mt-1">Stamps</p>
            </div>
          </div>

          {/* 10 stamp positions */}
          <div
            className="grid grid-cols-5 gap-2.5 sm:gap-3 mt-6"
            role={interactive ? 'group' : undefined}
            aria-label="Illustrative 10-stamp loyalty card"
          >
            {Array.from({ length: TOTAL_STAMPS }, (_, i) => {
              const filled = i < stamps;
              const isRewardSlot = i === TOTAL_STAMPS - 1;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!interactive}
                  onClick={() => handleToggleStamp(i)}
                  aria-label={`Stamp position ${i + 1}${filled ? ', completed' : ', remaining'}`}
                  aria-pressed={filled}
                  className={cn(
                    'aspect-square rounded-[12px] flex items-center justify-center transition-all duration-150',
                    interactive && 'cursor-pointer hover:scale-[1.04] active:scale-[0.97]',
                    !interactive && 'cursor-default',
                    filled
                      ? isRewardSlot
                        ? 'bg-[#F5B942] text-[#052E26] border border-[#F5B942]'
                        : 'bg-[#D1FAE5] text-[#052E26] border border-[#D1FAE5]'
                      : isRewardSlot
                        ? 'bg-[#052E26]/45 text-[#F5B942] border border-dashed border-[#F5B942]/60'
                        : 'bg-[#052E26]/35 text-[#D1FAE5]/55 border border-dashed border-[#D1FAE5]/30'
                  )}
                >
                  {filled ? (
                    isRewardSlot ? (
                      <Gift className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.4} aria-hidden="true" />
                    ) : (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.8} aria-hidden="true" />
                    )
                  ) : isRewardSlot ? (
                    <Gift className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                  ) : (
                    <span className="text-xs font-semibold tabular-nums">{i + 1}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Progress indicator */}
          <div className="mt-6 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#D1FAE5]/85 font-medium">
                {rewardUnlocked
                  ? 'Reward goal reached in preview'
                  : `${TOTAL_STAMPS - stamps} more stamp${TOTAL_STAMPS - stamps === 1 ? '' : 's'} to unlock reward`}
              </span>
              <span className="font-semibold tabular-nums text-[#D1FAE5]">{progressPercent}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#052E26]/60 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F5B942] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Reward footer */}
          <div className="mt-5 pt-4 border-t border-[#D1FAE5]/15 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-[#D1FAE5]/70">Example Reward</p>
              <p className="text-sm font-semibold text-white truncate">
                Free regular drink on 10th visit
              </p>
            </div>
            {interactive && (
              <button
                type="button"
                onClick={() => setStamps(7)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#D1FAE5]/80 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Reset preview stamps"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Explicit illustrative disclaimer */}
      <p className="mt-3 text-center text-xs text-[#64748B] dark:text-[#94ABA0]">
        Illustrative product preview{interactive ? ' · Tap stamps to test the layout' : ''}
      </p>
    </div>
  );
}
