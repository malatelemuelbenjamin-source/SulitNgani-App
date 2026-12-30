import { RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { CustomerQRCode } from '@/src/components/stamp/CustomerQRCode';
import { CustomerQRCountdown } from '@/src/components/stamp/CustomerQRCountdown';
import { sanitizeImageUrl } from '@/src/lib/utilities/helpers';
import type { GeneratedQrSessionResult } from '@/src/types/stamp';

export function CustomerQRDisplay({
  session,
  expired,
  refreshing,
  isLocalMode,
  onExpire,
  onRefresh,
}: {
  session: GeneratedQrSessionResult;
  expired: boolean;
  refreshing: boolean;
  isLocalMode: boolean;
  onExpire: () => void;
  onRefresh: () => void;
}) {
  const safeLogo = sanitizeImageUrl(session.business_logo_url);

  return (
    <div className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 sm:p-8 space-y-6 max-w-md mx-auto text-center">
      <div className="flex flex-col items-center gap-2.5">
        {safeLogo ? (
          <img
            src={safeLogo}
            alt={`${session.business_name} logo`}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-[14px] object-cover border border-[#E2E8E4] dark:border-[#233830]"
          />
        ) : (
          <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#064E3B] dark:text-[#A7F3D0] flex items-center justify-center">
            <Store className="w-6 h-6" aria-hidden="true" />
          </div>
        )}
        <div>
          <p className="text-xs font-semibold text-[#087F5B] dark:text-[#34D399]">
            {session.business_name}
          </p>
          <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
            {session.campaign_name}
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums mt-0.5">
            {session.current_stamps} / {session.required_stamps} stamps collected
          </p>
        </div>
      </div>

      <div className="flex justify-center">
        <CustomerQRCode value={session.qr_token} size={220} expired={expired} />
      </div>

      <CustomerQRCountdown
        expiresAt={session.expires_at}
        validitySeconds={session.validity_seconds}
        onExpire={onExpire}
      />

      <div className="rounded-[14px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1B16] px-4 py-3 space-y-1">
        <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94ABA0]">
          Manual Backup Code (if camera is unavailable)
        </p>
        <p
          className={`font-mono text-xl font-bold tracking-[0.14em] tabular-nums ${
            expired
              ? 'text-[#94A3B8] line-through'
              : 'text-[#14251F] dark:text-[#EDF4F0]'
          }`}
        >
          {session.manual_code}
        </p>
      </div>

      <div className="space-y-3">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          leftIcon={<RefreshCw className="w-4 h-4" />}
          loading={refreshing}
          onClick={onRefresh}
        >
          {expired ? 'Generate New QR Code' : 'Refresh QR Code'}
        </Button>

        <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] leading-relaxed flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399] shrink-0" aria-hidden="true" />
          <span>
            Opaque single-use token. No email, phone, or personal data inside the QR.
          </span>
        </p>

        {isLocalMode && (
          <p className="text-[11px] font-medium text-[#B45309] dark:text-[#FBBF24]">
            Development Mode — Local Data (connect Supabase for production QR security)
          </p>
        )}
      </div>
    </div>
  );
}
