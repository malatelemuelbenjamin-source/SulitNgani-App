import { Check, Sparkles, X } from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { formatBillingPhp } from '@/src/services/billing/billingStorage';
import type { BillingCycle, SubscriptionPlan } from '@/src/types/billing';
import { cn } from '@/src/lib/utilities/helpers';

export interface PlanCardProps {
  plan: SubscriptionPlan;
  billingCycle: BillingCycle;
  isCurrent?: boolean;
  ctaLabel?: string;
  ctaDisabled?: boolean;
  onSelect?: (plan: SubscriptionPlan) => void;
  footerNote?: string;
}

export function PlanCard({
  plan,
  billingCycle,
  isCurrent = false,
  ctaLabel,
  ctaDisabled = false,
  onSelect,
  footerNote,
}: PlanCardProps) {
  const displayPrice =
    billingCycle === 'annual' ? plan.price_annual_php : plan.price_monthly_php;

  const featureItems: Array<{ label: string; enabled: boolean }> = [
    { label: 'Digital loyalty cards & stamps', enabled: plan.features.loyalty_cards && plan.features.digital_stamps },
    { label: 'Reward redemption engine', enabled: plan.features.reward_redemption },
    { label: 'Coupons & promo campaigns', enabled: plan.features.coupons && plan.features.promotions },
    { label: 'Referral campaigns', enabled: plan.features.referrals },
    { label: 'Business analytics', enabled: plan.features.analytics_access },
    { label: 'Advanced reports & CSV export', enabled: plan.features.advanced_reports && plan.features.report_export },
    { label: 'Custom card branding', enabled: plan.features.custom_branding },
  ];

  return (
    <Card
      className={cn(
        'relative p-6 flex flex-col justify-between gap-6 transition-shadow hover:shadow-md',
        plan.is_featured && 'border-[#087F5B] ring-1 ring-[#087F5B]/25 dark:border-[#34D399]',
        isCurrent && 'bg-[#F0FDF4]/60 dark:bg-[#0F241B]'
      )}
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">{plan.name}</h3>
            {plan.is_featured && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#FEF3C7] text-[#92400E] dark:bg-[#3A280A] dark:text-[#FCD34D] text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Popular
              </span>
            )}
          </div>
          {plan.tagline && (
            <p className="text-xs font-medium text-[#087F5B] dark:text-[#34D399]">{plan.tagline}</p>
          )}
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0] leading-relaxed">
            {plan.description}
          </p>
        </div>

        <div className="pb-4 border-b border-[#EEF2EF] dark:border-[#1E312A]">
          {plan.is_custom_pricing ? (
            <div>
              <p className="text-3xl font-extrabold text-[#14251F] dark:text-[#EDF4F0]">Custom</p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] mt-1">
                Admin-managed terms &amp; limits
              </p>
            </div>
          ) : plan.is_trial_plan ? (
            <div>
              <p className="text-3xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {formatBillingPhp(0)}
                <span className="text-sm font-medium text-[#64748B] dark:text-[#94ABA0]">
                  {' '}/ {plan.trial_duration_days} days
                </span>
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] mt-1">
                One eligible free trial per business
              </p>
            </div>
          ) : (
            <div>
              <p className="text-3xl font-extrabold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                {formatBillingPhp(displayPrice)}
                <span className="text-sm font-medium text-[#64748B] dark:text-[#94ABA0]">
                  {' '}/ {billingCycle === 'annual' ? 'year' : 'month'}
                </span>
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums mt-1">
                {billingCycle === 'annual'
                  ? `Equivalent to ${formatBillingPhp(plan.price_annual_php / 12)}/mo`
                  : `${formatBillingPhp(plan.price_annual_php)} billed annually`}
              </p>
            </div>
          )}
        </div>

        {/* Configured limits */}
        <dl className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0E1915] border border-[#E2E8E4] dark:border-[#1E312A] p-2.5">
            <dt className="text-[#64748B] dark:text-[#94ABA0]">Branches</dt>
            <dd className="font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0] mt-0.5">
              Up to {plan.limits.max_branches}
            </dd>
          </div>
          <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0E1915] border border-[#E2E8E4] dark:border-[#1E312A] p-2.5">
            <dt className="text-[#64748B] dark:text-[#94ABA0]">Staff Seats</dt>
            <dd className="font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0] mt-0.5">
              Up to {plan.limits.max_staff}
            </dd>
          </div>
          <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0E1915] border border-[#E2E8E4] dark:border-[#1E312A] p-2.5">
            <dt className="text-[#64748B] dark:text-[#94ABA0]">Loyalty Cards</dt>
            <dd className="font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0] mt-0.5">
              Up to {plan.limits.max_loyalty_campaigns}
            </dd>
          </div>
          <div className="rounded-[10px] bg-[#FAFBF9] dark:bg-[#0E1915] border border-[#E2E8E4] dark:border-[#1E312A] p-2.5">
            <dt className="text-[#64748B] dark:text-[#94ABA0]">Promotions</dt>
            <dd className="font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0] mt-0.5">
              {plan.limits.max_promotions > 0 ? `Up to ${plan.limits.max_promotions}` : 'Not included'}
            </dd>
          </div>
        </dl>

        {/* Feature checklist */}
        <ul className="space-y-2 text-xs">
          {featureItems.map((item) => (
            <li
              key={item.label}
              className={cn(
                'flex items-center gap-2',
                item.enabled
                  ? 'text-[#14251F] dark:text-[#EDF4F0]'
                  : 'text-[#94A3B8] dark:text-[#5B7268] line-through'
              )}
            >
              {item.enabled ? (
                <Check className="w-4 h-4 text-[#087F5B] dark:text-[#34D399] shrink-0" />
              ) : (
                <X className="w-4 h-4 text-[#CBD5E1] dark:text-[#384D44] shrink-0" />
              )}
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-2 pt-2">
        {onSelect && (
          <Button
            variant={isCurrent ? 'secondary' : plan.is_featured ? 'primary' : 'outline'}
            fullWidth
            disabled={ctaDisabled}
            onClick={() => onSelect(plan)}
          >
            {ctaLabel || (isCurrent ? 'Current Plan' : `Select ${plan.name}`)}
          </Button>
        )}
        {footerNote && (
          <p className="text-[11px] text-center text-[#64748B] dark:text-[#94ABA0]">{footerNote}</p>
        )}
      </div>
    </Card>
  );
}
