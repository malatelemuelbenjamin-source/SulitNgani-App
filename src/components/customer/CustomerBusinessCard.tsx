import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Store } from 'lucide-react';
import { sanitizeImageUrl } from '@/src/lib/utilities/helpers';
import type { PublicBusinessSummary } from '@/src/types/customer';

export function CustomerBusinessCard({
  business,
  campaignCount,
}: {
  business: PublicBusinessSummary;
  campaignCount: number;
}) {
  const safeLogo = sanitizeImageUrl(business.logo_url);

  return (
    <Link
      to={`/customer/businesses/${business.id}`}
      className="group flex flex-col justify-between gap-4 rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-5 hover:border-[#087F5B]/50 dark:hover:border-[#34D399]/50 transition-colors"
    >
      <div className="space-y-3">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-[14px] bg-[#E8EFEA] dark:bg-[#1A2D26] border border-[#E2E8E4] dark:border-[#233830] flex items-center justify-center overflow-hidden shrink-0">
            {safeLogo ? (
              <img
                src={safeLogo}
                alt={business.business_name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className="w-5 h-5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] truncate">
              {business.business_name}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
              {business.category} · {business.municipality}
            </p>
          </div>
        </div>

        {business.description && (
          <p className="text-sm text-[#475569] dark:text-[#A9BCB3] line-clamp-2 leading-relaxed">
            {business.description}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2E8E4] dark:border-[#233830] text-xs">
        <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-[#94ABA0] min-w-0 truncate tabular-nums">
          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {campaignCount} loyalty card{campaignCount === 1 ? '' : 's'} · {business.branches.length} branch{business.branches.length === 1 ? '' : 'es'}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-[#087F5B] dark:text-[#34D399] shrink-0">
          View
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
