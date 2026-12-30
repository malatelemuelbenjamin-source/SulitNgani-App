import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { LoyaltyCardPreview } from '@/src/components/loyalty/LoyaltyCardPreview';
import { WalletStatusBadge } from '@/src/components/customer/CustomerFeedback';
import { formatManilaDateRange } from '@/src/services/loyalty/loyaltyValidationService';
import type { CustomerWalletCardView } from '@/src/types/customer';

export function CustomerWalletCard({
  card,
  view = 'grid',
}: {
  card: CustomerWalletCardView;
  view?: 'grid' | 'list';
}) {
  const detailPath = `/customer/wallet/${card.wallet_card.id}`;

  if (view === 'list') {
    return (
      <Link
        to={detailPath}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[18px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 hover:border-[#087F5B]/50 dark:hover:border-[#34D399]/50 transition-colors"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] dark:text-[#94ABA0]">
            <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
              {card.business_name}
            </span>
            <span aria-hidden="true">·</span>
            <span>{card.business_municipality}</span>
            <span aria-hidden="true">·</span>
            <WalletStatusBadge status={card.status} />
          </div>
          <h3 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0] truncate">
            {card.campaign_name}
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0] truncate">
            {formatManilaDateRange(card.starts_at, card.ends_at, card.no_expiration)}
            {card.eligible_branches.length > 0 && ` · ${card.eligible_branches.length} branch${card.eligible_branches.length === 1 ? '' : 'es'}`}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
          <div className="text-left sm:text-right">
            <p className="text-lg font-bold tabular-nums text-[#087F5B] dark:text-[#34D399]">
              {card.collected_stamps} / {card.required_stamps}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] tabular-nums">
              {card.progress_percentage}% completed
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={detailPath}
      className="group block rounded-[22px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-4 space-y-4 hover:border-[#087F5B]/50 dark:hover:border-[#34D399]/50 transition-colors"
    >
      <LoyaltyCardPreview
        businessName={card.business_name}
        businessLogoUrl={card.business_logo_url}
        campaignName={card.campaign_name}
        design={card.design_config}
        stamp={card.stamp_config}
        reward={card.reward_config}
        startsAt={card.starts_at}
        endsAt={card.ends_at}
        noExpiration={card.no_expiration}
        collectedStampsOverride={card.collected_stamps}
        showModeControls={false}
        compact
      />

      <div className="space-y-2 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <WalletStatusBadge status={card.status} />
          <span className="text-xs font-medium text-[#64748B] dark:text-[#94ABA0] tabular-nums">
            {card.progress_percentage}% completed
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#E2E8E4] dark:border-[#233830] text-xs text-[#64748B] dark:text-[#94ABA0]">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {card.business_municipality}
              {card.eligible_branches.length > 0 &&
                ` · ${card.eligible_branches.length} branch${card.eligible_branches.length === 1 ? '' : 'es'}`}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#087F5B] dark:text-[#34D399] shrink-0 group-hover:translate-x-0.5 transition-transform">
            View card
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
