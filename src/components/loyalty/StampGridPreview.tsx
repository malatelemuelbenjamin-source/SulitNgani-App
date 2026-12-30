import React from 'react';
import {
  Check,
  Coffee,
  Croissant,
  Crown,
  Gift,
  Heart,
  Leaf,
  ShoppingBag,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import { cn, sanitizeImageUrl } from '@/src/lib/utilities/helpers';
import type { StampConfiguration, StampIconKey } from '@/src/types/loyalty';

export function renderStampGlyph(
  icon: StampIconKey,
  className: string,
  logoUrl?: string | null
) {
  if (icon === 'business_logo') {
    const safeUrl = sanitizeImageUrl(logoUrl);
    if (safeUrl) {
      return (
        <img
          src={safeUrl}
          alt=""
          referrerPolicy="no-referrer"
          className={cn('rounded-full object-cover', className)}
        />
      );
    }
  }
  const map: Record<Exclude<StampIconKey, 'business_logo'>, React.ComponentType<{ className?: string }>> = {
    check: Check,
    star: Star,
    heart: Heart,
    coffee: Coffee,
    shopping_bag: ShoppingBag,
    gift: Gift,
    crown: Crown,
    leaf: Leaf,
    bread: Croissant,
    utensils: Utensils,
    sparkles: Sparkles,
  };
  const Icon = icon === 'business_logo' ? Star : map[icon];
  return <Icon className={className} aria-hidden="true" />;
}

function getColumnCount(stampCount: number, gridLayout: StampConfiguration['grid_layout'], compact: boolean): number {
  if (gridLayout === '4') return 4;
  if (gridLayout === '5') return 5;
  if (gridLayout === '6') return compact ? 5 : 6;
  if (stampCount <= 6) return Math.min(stampCount, compact ? 4 : 6);
  if (stampCount <= 8) return 4;
  if (stampCount <= 10) return 5;
  if (stampCount <= 12) return compact ? 4 : 6;
  if (stampCount <= 15) return 5;
  return compact ? 5 : 6;
}

export function StampGridPreview({
  config,
  collectedCount,
  businessLogoUrl,
  compact = false,
}: {
  config: StampConfiguration;
  collectedCount: number;
  businessLogoUrl?: string | null;
  compact?: boolean;
}) {
  const safeCount = Math.max(1, Math.min(30, config.stamp_count));
  const cols = getColumnCount(safeCount, config.grid_layout, compact);

  const sizeClass = compact
    ? 'w-7 h-7'
    : config.size === 'sm'
      ? 'w-8 h-8'
      : config.size === 'lg'
        ? 'w-11 h-11'
        : 'w-9 h-9';

  const iconSize = compact
    ? 'w-3.5 h-3.5'
    : config.size === 'sm'
      ? 'w-4 h-4'
      : config.size === 'lg'
        ? 'w-5 h-5'
        : 'w-[18px] h-[18px]';

  const gapClass =
    compact || config.spacing === 'compact'
      ? 'gap-1.5'
      : config.spacing === 'relaxed'
        ? 'gap-3'
        : 'gap-2';

  const shapeClass =
    config.shape === 'circle'
      ? 'rounded-full'
      : config.shape === 'rounded_square'
        ? 'rounded-[9px]'
        : config.shape === 'square'
          ? 'rounded-[2px]'
          : '';

  const hexagonStyle: React.CSSProperties | undefined =
    config.shape === 'hexagon'
      ? {
          clipPath: 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)',
        }
      : undefined;

  return (
    <div
      className={cn('grid justify-items-center', gapClass)}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      role="list"
      aria-label={`Simulated stamp grid: ${collectedCount} of ${safeCount} collected`}
    >
      {Array.from({ length: safeCount }).map((_, idx) => {
        const isCollected = idx < collectedCount;
        const isLast = idx === safeCount - 1;
        const isRewardSlot = isLast && collectedCount >= safeCount;

        return (
          <div
            key={idx}
            role="listitem"
            aria-label={`Stamp ${idx + 1}: ${isRewardSlot ? 'reward completed' : isCollected ? 'collected' : 'empty'}`}
            style={{
              backgroundColor: isCollected ? config.collected_color : config.empty_color,
              borderColor: isCollected ? config.collected_color : config.border_color,
              color: isCollected ? config.icon_color : config.border_color,
              ...hexagonStyle,
            }}
            className={cn(
              'flex items-center justify-center border shrink-0 select-none transition-transform duration-200 motion-reduce:transition-none',
              sizeClass,
              shapeClass,
              config.shape === 'hexagon' && 'border-0',
              isRewardSlot && 'scale-105'
            )}
          >
            {isRewardSlot ? (
              <Gift className={iconSize} aria-hidden="true" />
            ) : isCollected ? (
              renderStampGlyph(config.icon, iconSize, businessLogoUrl)
            ) : config.show_numbers ? (
              <span
                className={cn(
                  'font-semibold tabular-nums leading-none',
                  compact ? 'text-[10px]' : 'text-[11px]'
                )}
              >
                {idx + 1}
              </span>
            ) : (
              <span className="w-1 h-1 rounded-full opacity-35 bg-current" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}
