import { cn } from '@/src/lib/utilities/helpers';

export type LogoVariant = 'full' | 'icon';
export type LogoTone = 'light' | 'dark';

interface LogoProps {
  variant?: LogoVariant;
  tone?: LogoTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const iconSizes = {
  sm: 28,
  md: 34,
  lg: 44,
};

const textSizes = {
  sm: 'text-[17px]',
  md: 'text-[20px]',
  lg: 'text-[26px]',
};

/**
 * Original scalable SVG mark for SulitNgani:
 * Rounded geometric emerald frame, subtle stamp perforation, stylized S,
 * reward checkmark stroke, and subtle gold star sparkle.
 */
export function SulitNganiMark({
  size = 34,
  tone = 'light',
  className,
}: {
  size?: number;
  tone?: LogoTone;
  className?: string;
}) {
  const bgFill = tone === 'dark' ? '#FFFFFF' : '#087F5B';
  const strokeMain = tone === 'dark' ? '#087F5B' : '#FFFFFF';
  const frameStroke = tone === 'dark' ? '#064E3B' : '#D1FAE5';
  const checkStroke = tone === 'dark' ? '#087F5B' : '#D1FAE5';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill={bgFill} />
      <rect
        x="10"
        y="10"
        width="44"
        height="44"
        rx="11"
        stroke={frameStroke}
        strokeOpacity="0.38"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <path
        d="M39.5 22.5C37.8 20.6 35.1 19.5 32 19.5C27.2 19.5 24 22.2 24 25.8C24 29.8 27.9 31.1 32.3 32C36.6 32.9 40 34.4 40 38.4C40 42.3 36.4 45 31.6 45C28.1 45 25.1 43.7 23.2 41.3"
        stroke={strokeMain}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40 16L41.4 19.2L44.6 20.6L41.4 22L40 25.2L38.6 22L35.4 20.6L38.6 19.2L40 16Z"
        fill="#F5B942"
      />
      <path
        d="M21 37.5L24.2 40.5L29.5 34.8"
        stroke={checkStroke}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  variant = 'full',
  tone = 'light',
  size = 'md',
  className,
}: LogoProps) {
  const px = iconSizes[size];

  if (variant === 'icon') {
    return (
      <span className={cn('inline-flex items-center shrink-0', className)} aria-label="SulitNgani">
        <SulitNganiMark size={px} tone={tone} />
      </span>
    );
  }

  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0', className)}>
      <SulitNganiMark size={px} tone={tone} />
      <span
        className={cn(
          'font-bold tracking-tight leading-none',
          textSizes[size],
          tone === 'dark' ? 'text-white' : 'text-[#14251F] dark:text-[#EDF4F0]'
        )}
      >
        Sulit<span className={tone === 'dark' ? 'text-[#F5B942]' : 'text-[#087F5B] dark:text-[#34D399]'}>Ngani</span>
      </span>
    </span>
  );
}
