import { useState } from 'react';
import { Copy, Check, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { CustomerQRCode } from '@/src/components/stamp/CustomerQRCode';
import { CustomerQRCountdown } from '@/src/components/stamp/CustomerQRCountdown';
import { Button } from '@/src/components/ui/Button';
import type { GeneratedRewardClaimSessionResult } from '@/src/types/reward';

export function RewardClaimQRDisplay({
  session,
  isRefreshing,
  isCancelling,
  onRefresh,
  onCancel,
}: {
  session: GeneratedRewardClaimSessionResult;
  isRefreshing: boolean;
  isCancelling: boolean;
  onRefresh: () => void;
  onCancel: () => void;
}) {
  const [expired, setExpired] = useState(
    new Date(session.expires_at).getTime() <= Date.now()
  );
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(session.manual_code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  return (
    <div className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col items-center text-center space-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FEF3C7] dark:bg-[#2F240D] border border-[#FCD34D] dark:border-[#78350F] px-3 py-1 text-xs font-bold text-[#92400E] dark:text-[#FBBF24]">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          Single-Use Reward Claim QR
        </span>
        <p className="text-xs sm:text-sm text-[#475569] dark:text-[#A9BCB3] max-w-sm">
          Show this QR code to the cashier to redeem your reward. Do not share screenshots — it expires automatically and works only once.
        </p>
      </div>

      <div className="flex flex-col items-center gap-4">
        <CustomerQRCode
          value={session.claim_token}
          size={230}
          expired={expired}
        />

        <div className="w-full max-w-[300px]">
          <CustomerQRCountdown
            key={session.session_id}
            expiresAt={session.expires_at}
            validitySeconds={session.validity_seconds}
            onExpire={() => setExpired(true)}
          />
        </div>
      </div>

      {/* Short-lived manual backup code */}
      <div className="rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0B1512] p-4 space-y-2 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94ABA0]">
          Manual Backup Claim Code
        </p>
        <div className="flex items-center justify-center gap-2">
          <span
            className={
              expired
                ? 'font-mono text-2xl font-extrabold tracking-[0.18em] text-[#94A3B8] line-through tabular-nums'
                : 'font-mono text-2xl font-extrabold tracking-[0.18em] text-[#064E3B] dark:text-[#6EE7B7] tabular-nums'
            }
          >
            {session.manual_code}
          </span>
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            disabled={expired}
            aria-label="Copy manual claim code"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] border border-[#D4DDD6] dark:border-[#244035] bg-white dark:bg-[#111E19] text-[#14251F] dark:text-[#EDF4F0] hover:bg-[#ECFDF5] dark:hover:bg-[#1A2D26] disabled:opacity-40 cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-[#087F5B]" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
          Give this code to the cashier only if the camera scanner cannot read your screen.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Button
          type="button"
          variant="primary"
          size="md"
          fullWidth
          loading={isRefreshing}
          disabled={isCancelling}
          onClick={() => {
            setExpired(false);
            onRefresh();
          }}
          leftIcon={<RefreshCw className="w-4 h-4" />}
          className="min-h-[44px]"
        >
          Refresh Claim QR
        </Button>
        <Button
          type="button"
          variant="outline"
          size="md"
          fullWidth
          loading={isCancelling}
          disabled={isRefreshing}
          onClick={onCancel}
          leftIcon={<XCircle className="w-4 h-4" />}
          className="min-h-[44px]"
        >
          Cancel Claim
        </Button>
      </div>
    </div>
  );
}
