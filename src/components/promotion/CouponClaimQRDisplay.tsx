import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Clock, Copy, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { useToast } from '@/src/contexts/ToastContext';
import type { GeneratedCouponClaimSessionResult } from '@/src/types/promotion';

export function CouponClaimQRDisplay({
  session,
  isRefreshing,
  isCancelling,
  onRefresh,
  onCancel,
}: {
  session: GeneratedCouponClaimSessionResult;
  isRefreshing: boolean;
  isCancelling: boolean;
  onRefresh: () => void;
  onCancel: () => void;
}) {
  const { showToast } = useToast();
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(0, Math.ceil((new Date(session.expires_at).getTime() - Date.now()) / 1000))
  );

  useEffect(() => {
    const tick = () => {
      const rem = Math.max(
        0,
        Math.ceil((new Date(session.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(rem);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [session.expires_at]);

  const expired = secondsLeft <= 0;

  const copyBackupCode = async () => {
    try {
      await navigator.clipboard.writeText(session.manual_code);
      showToast({
        type: 'success',
        title: 'Backup code copied',
        description: session.manual_code,
      });
    } catch {
      showToast({
        type: 'info',
        title: 'Copy manually',
        description: session.manual_code,
      });
    }
  };

  return (
    <div className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-8 space-y-6 text-center">
      <div className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#FFFBEB] dark:bg-[#33250B] border border-[#F5B942]/70 px-3 py-1.5 text-xs font-bold text-[#92400E] dark:text-[#F5B942]">
        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
        <span>Single-Use Coupon Redemption QR</span>
      </div>

      {/* QR Container */}
      <div className="relative mx-auto w-fit rounded-[20px] bg-white p-5 border-2 border-[#087F5B]/20 shadow-sm">
        <QRCodeSVG
          value={session.qr_token}
          size={216}
          level="M"
          includeMargin={false}
          className={expired ? 'opacity-20 grayscale' : ''}
        />
        {expired && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[18px] bg-white/85 px-4">
            <Clock className="w-6 h-6 text-[#DC2626]" aria-hidden="true" />
            <p className="text-sm font-bold text-[#991B1B]">QR Session Expired</p>
            <Button
              variant="primary"
              size="sm"
              loading={isRefreshing}
              onClick={onRefresh}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Generate New QR
            </Button>
          </div>
        )}
      </div>

      {/* Countdown */}
      <div className="space-y-1">
        <p className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0]">
          {expired ? 'Session expired' : 'Expires in'}
        </p>
        <p
          className={`text-2xl font-extrabold tabular-nums ${
            expired
              ? 'text-[#DC2626]'
              : secondsLeft <= 15
                ? 'text-[#D97706]'
                : 'text-[#087F5B] dark:text-[#34D399]'
          }`}
        >
          {expired ? '0s' : `${secondsLeft}s`}
        </p>
      </div>

      {/* Manual Backup Code */}
      <div className="rounded-[16px] border border-dashed border-[#087F5B]/40 bg-[#F7F9F7] dark:bg-[#0F1C18] p-4 space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94ABA0]">
          Manual Backup Code
        </p>
        <div className="flex items-center justify-center gap-2">
          <span className="font-mono text-xl font-extrabold tracking-widest text-[#14251F] dark:text-[#EDF4F0] tabular-nums">
            {session.manual_code}
          </span>
          <button
            type="button"
            onClick={() => void copyBackupCode()}
            aria-label="Copy backup code"
            className="p-2 rounded-lg text-[#087F5B] dark:text-[#34D399] hover:bg-[#D1FAE5]/60 dark:hover:bg-[#1A3B2E] cursor-pointer"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0]">
          Show this QR or backup code to authorized staff to redeem your coupon. It is single-use and never redeems automatically.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Button
          variant="primary"
          size="md"
          loading={isRefreshing}
          onClick={onRefresh}
          leftIcon={<RefreshCw className="w-4 h-4" />}
          className="w-full sm:w-auto min-h-[44px]"
        >
          Refresh QR
        </Button>
        <Button
          variant="outline"
          size="md"
          loading={isCancelling}
          onClick={onCancel}
          leftIcon={<X className="w-4 h-4" />}
          className="w-full sm:w-auto min-h-[44px]"
        >
          Cancel Session
        </Button>
      </div>
    </div>
  );
}
