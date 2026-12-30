import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, Database } from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { getAnalyticsDataMode } from '@/src/services/analytics/analyticsService';

const BUSINESS_ANALYTICS_TABS = [
  { label: 'Overview', to: '/business/analytics/overview', alt: '/business/analytics' },
  { label: 'Customers', to: '/business/analytics/customers' },
  { label: 'Loyalty', to: '/business/analytics/loyalty' },
  { label: 'Promotions', to: '/business/analytics/promotions' },
  { label: 'Referrals', to: '/business/analytics/referrals' },
  { label: 'Branches', to: '/business/analytics/branches' },
  { label: 'Reports', to: '/business/analytics/reports' },
];

export function AnalyticsPageHeader({
  title,
  description,
  generatedAt,
  actions,
}: {
  title: string;
  description: string;
  generatedAt?: string | null;
  actions?: React.ReactNode;
}) {
  const location = useLocation();
  const dataMode = getAnalyticsDataMode();

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8E4] dark:border-[#233830]">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              {title}
            </h1>
            {dataMode === 'local' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] bg-[#FEF3C7] dark:bg-[#3A280A] px-2 py-0.5 rounded-[6px]">
                <Database className="w-3 h-3" aria-hidden="true" />
                Development Mode — Local Data
              </span>
            )}
          </div>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0] max-w-2xl">{description}</p>
          {generatedAt && (
            <p className="inline-flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#7E968C] tabular-nums">
              <Clock className="w-3 h-3" aria-hidden="true" />
              Last updated: {formatManilaDateTime(generatedAt)} (Asia/Manila)
            </p>
          )}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>

      {/* Sub-navigation tabs */}
      <nav
        aria-label="Business Analytics sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 print:hidden"
      >
        {BUSINESS_ANALYTICS_TABS.map((tab) => {
          const active =
            location.pathname === tab.to || (tab.alt ? location.pathname === tab.alt : false);
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                'px-3 py-1.5 rounded-[9px] text-xs font-semibold whitespace-nowrap transition-colors',
                active
                  ? 'bg-[#087F5B] text-white'
                  : 'text-[#475569] hover:text-[#14251F] hover:bg-[#E8EFEA] dark:text-[#A9BCB3] dark:hover:text-[#EDF4F0] dark:hover:bg-[#1A2D26]'
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
