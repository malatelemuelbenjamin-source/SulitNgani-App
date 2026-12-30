import { AlertTriangle } from 'lucide-react';
import {
  getContrastRatio,
  isValidHexColor,
} from '@/src/services/loyalty/loyaltyValidationService';

export function CardColorPicker({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  error?: string;
}) {
  const safePickerValue = isValidHexColor(value) ? value : '#087F5B';

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={safePickerValue}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="w-10 h-10 p-0.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] cursor-pointer shrink-0"
        />
        <input
          type="text"
          value={value}
          maxLength={7}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          placeholder="#087F5B"
          aria-label={`${label} HEX value`}
          className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm font-mono tabular-nums text-[#14251F] dark:text-[#EDF4F0] focus:outline-none focus:ring-2 focus:ring-[#087F5B]/30"
        />
      </div>
      {error && <p className="text-xs text-[#DC2626] dark:text-[#F87171]">{error}</p>}
    </div>
  );
}

export function ContrastWarning({
  foreground,
  background,
}: {
  foreground: string;
  background: string;
}) {
  const ratio = getContrastRatio(foreground, background);
  if (!isValidHexColor(foreground) || !isValidHexColor(background) || ratio >= 4.5) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[#F59E0B]/40 bg-[#FFFBEB] dark:border-[#B45309]/50 dark:bg-[#261D0D] text-xs text-[#92400E] dark:text-[#FDE68A]"
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <p>
        Low text contrast (<strong className="tabular-nums">{ratio}:1</strong>). Aim for at least{' '}
        <strong>4.5:1</strong> between text and background colors so customers can read your card easily.
      </p>
    </div>
  );
}
