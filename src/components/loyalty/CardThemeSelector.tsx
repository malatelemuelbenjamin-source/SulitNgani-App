import { Check, Lock, RotateCcw } from 'lucide-react';
import { CARD_THEME_PRESETS, type CardThemePreset } from '@/src/config/loyaltyThemes';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utilities/helpers';

export function CardThemeSelector({
  selectedThemeId,
  allowsPremiumThemes,
  onSelectTheme,
  onResetDefault,
}: {
  selectedThemeId: string;
  allowsPremiumThemes: boolean;
  onSelectTheme: (preset: CardThemePreset) => void;
  onResetDefault: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Preset Themes
          </p>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
            Design presets only — choose a palette and customize every detail below.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          onClick={onResetDefault}
        >
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {CARD_THEME_PRESETS.map((preset) => {
          const isSelected = selectedThemeId === preset.id;
          const locked = Boolean(preset.isPremium) && !allowsPremiumThemes;
          return (
            <button
              key={preset.id}
              type="button"
              disabled={locked}
              onClick={() => onSelectTheme(preset)}
              title={
                locked
                  ? `${preset.name} requires Business or Premium plan`
                  : preset.description
              }
              className={cn(
                'relative text-left p-2.5 rounded-[12px] border transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed',
                isSelected
                  ? 'border-[#087F5B] bg-[#D1FAE5]/25 dark:border-[#34D399] dark:bg-[#132920]'
                  : 'border-[#E2E8E4] dark:border-[#233830] hover:border-[#087F5B]/50'
              )}
            >
              <div
                className="h-9 w-full rounded-[8px] border border-black/10 flex items-center justify-between px-2 mb-2"
                style={{
                  backgroundImage:
                    preset.design.background_style === 'gradient'
                      ? `linear-gradient(135deg, ${preset.design.background_color}, ${preset.design.secondary_color})`
                      : undefined,
                  backgroundColor: preset.design.background_color,
                }}
              >
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: preset.design.accent_color }}
                />
                {isSelected && (
                  <Check
                    className="w-3.5 h-3.5"
                    style={{ color: preset.design.text_color }}
                    aria-hidden="true"
                  />
                )}
                {locked && (
                  <Lock
                    className="w-3.5 h-3.5"
                    style={{ color: preset.design.text_color }}
                    aria-hidden="true"
                  />
                )}
              </div>
              <p className="text-[11px] font-semibold text-[#14251F] dark:text-[#EDF4F0] truncate">
                {preset.name}
              </p>
              {locked && (
                <p className="text-[10px] text-[#B45309] dark:text-[#FBBF24]">Upgrade plan</p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
