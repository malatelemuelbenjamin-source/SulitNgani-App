import { useEffect, useState } from 'react';
import { Clock, AlertTriangle } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';

export function CustomerQRCountdown({
  expiresAt,
  validitySeconds,
  onExpire,
}: {
  expiresAt: string;
  validitySeconds: number;
  onExpire?: () => void;
}) {
  const computeRemaining = () =>
    Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000));

  const [remaining, setRemaining] = useState<number>(computeRemaining);

  useEffect(() => {
    const initial = computeRemaining();
    setRemaining(initial);
    if (initial <= 0) {
      onExpire?.();
      return undefined;
    }

    let expiredNotified = false;
    const timer = window.setInterval(() => {
      const next = Math.max(
        0,
        Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)
      );
      setRemaining(next);
      if (next <= 0 && !expiredNotified) {
        expiredNotified = true;
        window.clearInterval(timer);
        onExpire?.();
      }
    }, 500);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);

  const pct = Math.max(0, Math.min(100, (remaining / Math.max(1, validitySeconds)) * 100));
  const urgent = remaining > 0 && remaining <= 15;
  const expired = remaining <= 0;

  return (
    <div className="space-y-2 w-full">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span
          className={cn(
            'inline-flex items-center gap-1.5',
            expired
              ? 'text-[#DC2626] dark:text-[#F87171]'
              : urgent
                ? 'text-[#B45309] dark:text-[#FBBF24]'
                : 'text-[#087F5B] dark:text-[#34D399]'
          )}
        >
          {expired ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{expired ? 'QR code expired' : 'Single-use code active'}</span>
        </span>
        <span className="tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
          {expired ? '0s' : `${remaining}s left`}
        </span>
      </div>

      <div className="h-1.5 rounded-full bg-[#E8EFEA] dark:bg-[#1D3129] overflow-hidden">
        <div
          className={cn(
            'h-full transition-all duration-300 motion-reduce:transition-none',
            expired
              ? 'bg-[#DC2626]'
              : urgent
                ? 'bg-[#F5B942]'
                : 'bg-[#087F5B] dark:bg-[#34D399]'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
