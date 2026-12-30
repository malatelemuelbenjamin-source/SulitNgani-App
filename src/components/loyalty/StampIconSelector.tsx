import {
  MAX_STAMP_COUNT,
  MIN_STAMP_COUNT,
  STAMP_COUNT_PRESETS,
  STAMP_ICON_OPTIONS,
  STAMP_SHAPE_OPTIONS,
} from '@/src/config/loyaltyThemes';
import { CardColorPicker } from '@/src/components/loyalty/CardColorPicker';
import { renderStampGlyph } from '@/src/components/loyalty/StampGridPreview';
import { cn } from '@/src/lib/utilities/helpers';
import type { StampConfiguration } from '@/src/types/loyalty';

export function StampIconSelector({
  config,
  businessLogoUrl,
  disabled = false,
  error,
  onChange,
}: {
  config: StampConfiguration;
  businessLogoUrl?: string | null;
  disabled?: boolean;
  error?: string;
  onChange: (patch: Partial<StampConfiguration>) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Stamp Count */}
      <div className="space-y-2.5">
        <label className="block text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          Required Stamp Count
        </label>
        <div className="flex flex-wrap gap-2">
          {STAMP_COUNT_PRESETS.map((count) => {
            const active = config.stamp_count === count;
            return (
              <button
                key={count}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ stamp_count: count })}
                className={cn(
                  'h-9 px-3.5 rounded-[10px] border text-sm font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                  active
                    ? 'bg-[#087F5B] text-white border-[#087F5B]'
                    : 'bg-white dark:bg-[#0F1C18] text-[#14251F] dark:text-[#EDF4F0] border-[#E2E8E4] dark:border-[#233830] hover:border-[#087F5B]/60'
                )}
              >
                {count}
              </button>
            );
          })}
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#64748B] dark:text-[#94ABA0]">Custom:</span>
            <input
              type="number"
              min={MIN_STAMP_COUNT}
              max={MAX_STAMP_COUNT}
              disabled={disabled}
              value={config.stamp_count}
              aria-label="Custom stamp count"
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n)) {
                  onChange({ stamp_count: Math.max(MIN_STAMP_COUNT, Math.min(MAX_STAMP_COUNT, Math.round(n))) });
                }
              }}
              className="w-20 h-9 px-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm font-semibold tabular-nums text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-50"
            />
          </div>
        </div>
        <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
          Supported range: {MIN_STAMP_COUNT} to {MAX_STAMP_COUNT} stamps. Updating this automatically updates Reward Configuration.
        </p>
        {error && <p className="text-xs text-[#DC2626] dark:text-[#F87171]">{error}</p>}
      </div>

      {/* Stamp Icon */}
      <div className="space-y-2.5">
        <label className="block text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          Stamp Icon
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {STAMP_ICON_OPTIONS.map((opt) => {
            const active = config.icon === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ icon: opt.key })}
                className={cn(
                  'flex items-center gap-2 p-2.5 rounded-[10px] border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                  active
                    ? 'border-[#087F5B] bg-[#D1FAE5]/30 text-[#064E3B] dark:border-[#34D399] dark:bg-[#132920] dark:text-[#A7F3D0]'
                    : 'border-[#E2E8E4] dark:border-[#233830] text-[#475569] dark:text-[#CBD5E1] hover:border-[#087F5B]/50'
                )}
              >
                {renderStampGlyph(opt.key, 'w-4 h-4 shrink-0', businessLogoUrl)}
                <span className="truncate">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stamp Shape */}
      <div className="space-y-2.5">
        <label className="block text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          Stamp Shape
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {STAMP_SHAPE_OPTIONS.map((opt) => {
            const active = config.shape === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ shape: opt.key })}
                className={cn(
                  'h-10 px-3 rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50',
                  active
                    ? 'border-[#087F5B] bg-[#D1FAE5]/30 text-[#064E3B] dark:border-[#34D399] dark:bg-[#132920] dark:text-[#A7F3D0]'
                    : 'border-[#E2E8E4] dark:border-[#233830] text-[#475569] dark:text-[#CBD5E1] hover:border-[#087F5B]/50'
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Layout & Display */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Stamp Size
          </label>
          <select
            disabled={disabled}
            value={config.size}
            onChange={(e) => onChange({ size: e.target.value as StampConfiguration['size'] })}
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
          >
            <option value="sm">Small</option>
            <option value="md">Medium</option>
            <option value="lg">Large</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Spacing
          </label>
          <select
            disabled={disabled}
            value={config.spacing}
            onChange={(e) => onChange({ spacing: e.target.value as StampConfiguration['spacing'] })}
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
          >
            <option value="compact">Compact</option>
            <option value="normal">Normal</option>
            <option value="relaxed">Relaxed</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Grid Columns
          </label>
          <select
            disabled={disabled}
            value={config.grid_layout}
            onChange={(e) => onChange({ grid_layout: e.target.value as StampConfiguration['grid_layout'] })}
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
          >
            <option value="auto">Automatic</option>
            <option value="4">4 per row</option>
            <option value="5">5 per row</option>
            <option value="6">6 per row</option>
          </select>
        </div>
      </div>

      <label className="inline-flex items-center gap-2.5 text-sm text-[#14251F] dark:text-[#EDF4F0] cursor-pointer">
        <input
          type="checkbox"
          disabled={disabled}
          checked={config.show_numbers}
          onChange={(e) => onChange({ show_numbers: e.target.checked })}
          className="w-4 h-4 accent-[#087F5B]"
        />
        <span>Show stamp numbers inside empty slots</span>
      </label>

      {/* Stamp Colors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A]">
        <CardColorPicker
          label="Collected Stamp Color"
          value={config.collected_color}
          onChange={(hex) => onChange({ collected_color: hex })}
        />
        <CardColorPicker
          label="Stamp Icon Color"
          value={config.icon_color}
          onChange={(hex) => onChange({ icon_color: hex })}
        />
        <CardColorPicker
          label="Empty Stamp Color"
          value={config.empty_color.startsWith('#') ? config.empty_color : '#E2E8E4'}
          onChange={(hex) => onChange({ empty_color: hex })}
        />
        <CardColorPicker
          label="Stamp Border Color"
          value={config.border_color.startsWith('#') ? config.border_color : '#94A3B8'}
          onChange={(hex) => onChange({ border_color: hex })}
        />
      </div>
    </div>
  );
}
