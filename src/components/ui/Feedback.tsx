import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Loader2,
  ChevronRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn, sanitizeImageUrl } from '@/src/lib/utilities/helpers';
import type { BusinessStatus } from '@/src/types/database';

/**
 * Semantic status indicator pairing color + icon + explicit text label
 * so state is never communicated by hue alone.
 */
export function StatusLabel({
  status,
  className,
}: {
  status: BusinessStatus | 'coming_soon' | 'verified' | 'unverified';
  className?: string;
}) {
  const map = {
    pending: {
      icon: Clock,
      label: 'Pending Verification',
      cls: 'text-[#B45309] dark:text-[#FBBF24]',
    },
    active: {
      icon: CheckCircle2,
      label: 'Active',
      cls: 'text-[#15803D] dark:text-[#4ADE80]',
    },
    verified: {
      icon: CheckCircle2,
      label: 'Verified',
      cls: 'text-[#15803D] dark:text-[#4ADE80]',
    },
    suspended: {
      icon: XCircle,
      label: 'Suspended',
      cls: 'text-[#DC2626] dark:text-[#F87171]',
    },
    unverified: {
      icon: AlertTriangle,
      label: 'Verification Pending',
      cls: 'text-[#B45309] dark:text-[#FBBF24]',
    },
    coming_soon: {
      icon: Clock,
      label: 'Coming Soon',
      cls: 'text-[#64748B] dark:text-[#94ABA0]',
    },
  };
  const cfg = map[status];
  const Icon = cfg.icon;

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', cfg.cls, className)}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const safeSrc = sanitizeImageUrl(src);
  const sizeMap = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
  };
  const initials = (name || 'SN')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  if (safeSrc) {
    return (
      <img
        src={safeSrc}
        alt={name || 'Avatar'}
        referrerPolicy="no-referrer"
        className={cn(
          'rounded-[12px] object-cover border border-[#E2E8E4] dark:border-[#233830] shrink-0',
          sizeMap[size],
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name || 'Avatar'}
      className={cn(
        'rounded-[12px] bg-[#D1FAE5] text-[#064E3B] dark:bg-[#1A3B2E] dark:text-[#A7F3D0] font-semibold inline-flex items-center justify-center shrink-0 select-none',
        sizeMap[size],
        className
      )}
    >
      {initials || 'SN'}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-[10px] bg-[#E6ECE8] dark:bg-[#1E332B]', className)}
    />
  );
}

export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12" role="status" aria-live="polite">
      <Loader2 className="w-6 h-6 text-[#087F5B] animate-spin" aria-hidden="true" />
      <span className="text-sm text-[#64748B] dark:text-[#94ABA0]">{label}</span>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-12 px-6 rounded-[16px] border border-dashed border-[#CFD9D2] dark:border-[#284037] bg-[#FAFBF9] dark:bg-[#101D18]',
        className
      )}
    >
      <div className="w-12 h-12 rounded-[14px] bg-[#D1FAE5]/70 dark:bg-[#193A2E] text-[#087F5B] dark:text-[#34D399] flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#14251F] dark:text-[#EDF4F0]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#94ABA0] max-w-md leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  action,
}: {
  title?: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 p-5 rounded-[14px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414]"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#DC2626] dark:text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]">{title}</h3>
          <p className="text-sm text-[#7F1D1D] dark:text-[#FECACA] leading-relaxed">{description}</p>
        </div>
      </div>
      {action && <div className="pl-8">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#E2E8E4] dark:border-[#233830]">
      <div className="space-y-1 min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0] max-w-2xl">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0 flex items-center gap-3">{action}</div>}
    </div>
  );
}

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-[#64748B] dark:text-[#94ABA0] min-w-0">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="hover:text-[#087F5B] dark:hover:text-[#34D399] transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ) : (
              <span
                className={cn(
                  'truncate',
                  isLast && 'font-medium text-[#14251F] dark:text-[#EDF4F0]'
                )}
              >
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
