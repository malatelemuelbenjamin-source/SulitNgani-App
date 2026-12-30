import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, History, Store } from 'lucide-react';
import { CouponStatusBadge } from '@/src/components/promotion/PromotionBadges';
import { Button } from '@/src/components/ui/Button';
import { formatManilaDate } from '@/src/components/business/BusinessBadges';
import { cn } from '@/src/lib/utilities/helpers';
import type { CustomerCouponView } from '@/src/types/promotion';

export function CouponTicketCard({ view }: { view: CustomerCouponView }) {
  const { coupon, effective_status, discount_label, business_name, business_logo_url } = view;
  const isActive = effective_status === 'CLAIMED' || effective_status === 'AVAILABLE';
  const isRedeemed = effective_status === 'REDEEMED';

  return (
    <article
      className={cn(
        'relative rounded-[22px] border overflow-hidden flex flex-col justify-between bg-white dark:bg-[#111E19] transition-colors',
        isActive
          ? 'border-[#F5B942]/70 hover:border-[#087F5B]/60'
          : isRedeemed
            ? 'border-[#6EE7B7] dark:border-[#1E5942]'
            : 'border-[#E2E8E4] dark:border-[#233830] opacity-85'
      )}
    >
      {/* Ticket top accent strip */}
      <div
        className={cn(
          'px-5 pt-4 pb-3 border-b border-dashed',
          isActive
            ? 'bg-gradient-to-br from-[#064E3B] to-[#087F5B] text-white border-white/25'
            : isRedeemed
              ? 'bg-[#ECFDF5] dark:bg-[#112A20] text-[#064E3B] dark:text-[#A7F3D0] border-[#6EE7B7]/60 dark:border-[#1E5942]'
              : 'bg-[#F1F5F9] dark:bg-[#1A2420] text-[#475569] dark:text-[#94ABA0] border-[#CBD5E1] dark:border-[#2C3F37]'
        )}
      >
        <div className="flex items-start justify-between gap-2 mb-2">
          <p
            className={cn(
              'text-xs font-semibold inline-flex items-center gap-1.5 min-w-0',
              isActive ? 'text-[#D1FAE5]' : 'text-current'
            )}
          >
            {business_logo_url ? (
              <img
                src={business_logo_url}
                alt={business_name}
                className="w-5 h-5 rounded-md object-cover bg-white shrink-0"
              />
            ) : (
              <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{business_name}</span>
          </p>
          <CouponStatusBadge status={effective_status} />
        </div>

        <p className="text-xl font-extrabold tracking-tight tabular-nums leading-tight">
          {discount_label}
        </p>
        <h3 className="mt-1 text-sm font-semibold leading-snug line-clamp-1">
          {coupon.promotion_snapshot.title}
        </h3>
      </div>

      {/* Ticket body */}
      <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5 text-xs text-[#64748B] dark:text-[#94ABA0]">
          <p className="font-mono text-[11px] font-bold text-[#14251F] dark:text-[#EDF4F0]">
            {coupon.coupon_code}
          </p>
          {coupon.expires_at && (
            <p className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {effective_status === 'EXPIRED' ? 'Expired' : 'Valid until'}{' '}
                {formatManilaDate(coupon.expires_at)}
              </span>
            </p>
          )}
          {view.eligible_branches.length > 0 && (
            <p className="truncate">
              Branch: {view.eligible_branches.map((b) => b.branch_name).join(', ')}
            </p>
          )}
          {coupon.promotion_snapshot.terms_and_conditions && (
            <p className="line-clamp-2 text-[11px] leading-relaxed">
              {coupon.promotion_snapshot.terms_and_conditions}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A]">
          {isActive && view.is_redeemable ? (
            <Link to={`/customer/coupons/${coupon.id}/claim`} className="flex-1">
              <Button
                variant="primary"
                size="sm"
                fullWidth
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                className="min-h-[40px]"
              >
                Use Coupon QR
              </Button>
            </Link>
          ) : (
            <Link to={`/customer/coupons/${coupon.id}`} className="flex-1">
              <Button variant="outline" size="sm" fullWidth className="min-h-[40px]">
                View Details
              </Button>
            </Link>
          )}
          <Link
            to={`/customer/coupons/${coupon.id}/history`}
            aria-label={`History for ${coupon.promotion_snapshot.title}`}
          >
            <Button variant="ghost" size="sm" className="min-h-[40px] min-w-[40px] px-2">
              <History className="w-4 h-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>
    </article>
  );
}
