import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/src/lib/utilities/helpers';

interface QRCodeDisplayProps {
  value: string;
  label?: string;
  sublabel?: string;
  size?: number;
  className?: string;
  showCopy?: boolean;
}

export function QRCodeDisplay({
  value,
  label,
  sublabel,
  size = 156,
  className,
  showCopy = true,
}: QRCodeDisplayProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback ignored
    }
  };

  return (
    <div className={cn('inline-flex flex-col items-center gap-3', className)}>
      <div className="p-3.5 rounded-[16px] bg-white border border-[#E2E8E4] shadow-xs">
        <QRCodeSVG
          value={value}
          size={size}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#052E26"
          includeMargin={false}
        />
      </div>
      {(label || sublabel || showCopy) && (
        <div className="text-center space-y-1 max-w-[220px]">
          {label && (
            <p className="text-xs font-mono font-semibold text-[#14251F] dark:text-[#EDF4F0] break-all">
              {label}
            </p>
          )}
          {sublabel && (
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{sublabel}</p>
          )}
          {showCopy && (
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline pt-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
