import React, { useState } from 'react';
import { Keyboard } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { normalizeManualCode } from '@/src/services/stamp/stampStorage';

interface ManualCodeEntryProps {
  disabled?: boolean;
  isValidating?: boolean;
  onSubmitCode: (normalizedCode: string) => void;
}

/**
 * Fallback validation input for devices without camera access or poor lighting.
 * Accepts the short-lived 8-character code displayed below the customer's QR code.
 */
export function ManualCodeEntry({
  disabled = false,
  isValidating = false,
  onSubmitCode,
}: ManualCodeEntryProps) {
  const [rawCode, setRawCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeManualCode(rawCode);
    if (normalized.replace(/-/g, '').length < 6) {
      setError('Enter the 8-character code shown below the customer’s QR code.');
      return;
    }
    setError(null);
    onSubmitCode(normalized);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[24px] border border-[#E5EAE6] dark:border-[#1E332B] bg-white dark:bg-[#111E19] p-5 space-y-3"
    >
      <div className="flex items-center gap-2">
        <Keyboard className="w-4 h-4 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
        <h2 className="text-base font-bold text-[#0F1F1A] dark:text-[#F1F6F3]">
          Enter Code Manually
        </h2>
      </div>
      <p className="text-xs text-[#5B6B64] dark:text-[#98ABA3]">
        If the camera cannot read the screen, enter the customer’s short-lived 8-character code (e.g. ABCD-2345).
      </p>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={rawCode}
          onChange={(e) => {
            setRawCode(e.target.value.toUpperCase());
            if (error) setError(null);
          }}
          placeholder="ABCD-2345"
          maxLength={12}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={disabled || isValidating}
          aria-label="Customer manual QR code"
          className="flex-1 min-h-[48px] rounded-xl border border-[#D4DDD6] dark:border-[#244035] bg-[#F7F9F7] dark:bg-[#0B1512] px-4 text-center sm:text-left font-mono text-base font-bold tracking-[0.18em] text-[#0F1F1A] dark:text-[#F1F6F3] placeholder:tracking-normal placeholder:font-sans placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-[#087F5B] disabled:opacity-60"
        />
        <Button
          type="submit"
          variant="outline"
          disabled={disabled || isValidating || !rawCode.trim()}
          className="min-h-[48px] px-6 shrink-0"
        >
          {isValidating ? 'Validating...' : 'Validate Code'}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
          {error}
        </p>
      )}
    </form>
  );
}
