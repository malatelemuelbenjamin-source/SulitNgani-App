import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#087F5B] text-white hover:bg-[#064E3B] active:bg-[#052E26] border border-transparent dark:bg-[#087F5B] dark:hover:bg-[#0B996E]',
  secondary:
    'bg-[#D1FAE5] text-[#064E3B] hover:bg-[#B7F2D4] border border-transparent dark:bg-[#193A2E] dark:text-[#A7F3D0] dark:hover:bg-[#214B3C]',
  outline:
    'bg-transparent text-[#14251F] border border-[#E2E8E4] hover:bg-[#EDF2EE] dark:text-[#EDF4F0] dark:border-[#233830] dark:hover:bg-[#1B2F28]',
  ghost:
    'bg-transparent text-[#14251F] border border-transparent hover:bg-[#EDF2EE] dark:text-[#D9E6DF] dark:hover:bg-[#1B2F28]',
  destructive:
    'bg-[#DC2626] text-white hover:bg-[#B91C1C] border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-[10px] gap-1.5',
  md: 'h-11 px-5 text-sm rounded-[12px] gap-2',
  lg: 'h-12 px-6 text-[15px] rounded-[12px] gap-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      fullWidth = false,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          'inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer select-none',
          'disabled:opacity-60 disabled:cursor-not-allowed',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
