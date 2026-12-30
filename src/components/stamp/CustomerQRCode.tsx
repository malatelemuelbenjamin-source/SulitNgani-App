import { QRCodeSVG } from 'qrcode.react';
import { cn } from '@/src/lib/utilities/helpers';

export function CustomerQRCode({
  value,
  size = 220,
  expired = false,
  className,
}: {
  value: string;
  size?: number;
  expired?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative inline-flex items-center justify-center rounded-[20px] bg-white p-4 border border-[#E2E8E4] shadow-sm',
        className
      )}
    >
      <div className={cn(expired && 'opacity-15 blur-[2px] select-none pointer-events-none')}>
        <QRCodeSVG
          value={value}
          size={size}
          level="M"
          includeMargin={false}
          bgColor="#FFFFFF"
          fgColor="#052E26"
        />
      </div>
      {expired && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center">
          <span className="text-sm font-bold text-[#DC2626] bg-white/95 px-3 py-1.5 rounded-[10px] border border-[#FECACA]">
            Expired — Refresh QR
          </span>
        </div>
      )}
    </div>
  );
}
