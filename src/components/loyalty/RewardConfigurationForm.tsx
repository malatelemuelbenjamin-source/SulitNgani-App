import { Info } from 'lucide-react';
import { formatPhp } from '@/src/services/loyalty/loyaltyValidationService';
import type { RewardConfiguration, RewardType } from '@/src/types/loyalty';

const REWARD_TYPE_OPTIONS: Array<{ value: RewardType; label: string }> = [
  { value: 'free_product', label: 'Free Product' },
  { value: 'free_service', label: 'Free Service' },
  { value: 'fixed_discount', label: 'Fixed Discount (PHP)' },
  { value: 'percentage_discount', label: 'Percentage Discount (%)' },
  { value: 'custom_reward', label: 'Custom Reward' },
];

export function RewardConfigurationForm({
  reward,
  stampCount,
  errors,
  disabled = false,
  onChange,
}: {
  reward: RewardConfiguration;
  stampCount: number;
  errors: Record<string, string>;
  disabled?: boolean;
  onChange: (patch: Partial<RewardConfiguration>) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] text-xs text-[#475569] dark:text-[#CBD5E1]">
        <Info className="w-4 h-4 text-[#087F5B] dark:text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          These settings define reward rules for future stamp collection and redemption phases. No real rewards or vouchers are issued in Phase 4.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Reward Name <span className="text-[#DC2626]">*</span>
          </label>
          <input
            type="text"
            disabled={disabled}
            value={reward.reward_name}
            onChange={(e) => onChange({ reward_name: e.target.value })}
            placeholder="e.g. Free Regular Iced Coffee"
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          />
          {errors.reward_name && <p className="text-xs text-[#DC2626]">{errors.reward_name}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Reward Type
          </label>
          <select
            disabled={disabled}
            value={reward.reward_type}
            onChange={(e) =>
              onChange({
                reward_type: e.target.value as RewardType,
                discount_amount_php: null,
                discount_percentage: null,
                max_discount_amount_php: null,
              })
            }
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          >
            {REWARD_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Required Stamps (synced with Step 3)
          </label>
          <input
            type="number"
            readOnly
            value={stampCount}
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F1F5F3] dark:bg-[#162721] text-sm font-semibold tabular-nums text-[#475569] dark:text-[#CBD5E1]"
          />
          {errors.required_stamps && <p className="text-xs text-[#DC2626]">{errors.required_stamps}</p>}
        </div>

        {/* Conditional Reward Fields */}
        {reward.reward_type === 'fixed_discount' && (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
              Discount Amount (PHP) <span className="text-[#DC2626]">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#64748B]">₱</span>
              <input
                type="number"
                min={0.01}
                step="0.01"
                disabled={disabled}
                value={reward.discount_amount_php ?? ''}
                onChange={(e) =>
                  onChange({ discount_amount_php: e.target.value ? Number(e.target.value) : null })
                }
                placeholder="100.00"
                className="w-full h-10 pl-7 pr-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm tabular-nums text-[#14251F] dark:text-[#EDF4F0]"
              />
            </div>
            {reward.discount_amount_php !== null && reward.discount_amount_php > 0 && (
              <p className="text-[11px] text-[#087F5B] dark:text-[#34D399] tabular-nums">
                Formatted: {formatPhp(reward.discount_amount_php)}
              </p>
            )}
            {errors.discount_amount_php && (
              <p className="text-xs text-[#DC2626]">{errors.discount_amount_php}</p>
            )}
          </div>
        )}

        {reward.reward_type === 'percentage_discount' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                Discount Percentage (%) <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={100}
                disabled={disabled}
                value={reward.discount_percentage ?? ''}
                onChange={(e) =>
                  onChange({ discount_percentage: e.target.value ? Number(e.target.value) : null })
                }
                placeholder="20"
                className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm tabular-nums text-[#14251F] dark:text-[#EDF4F0]"
              />
              {errors.discount_percentage && (
                <p className="text-xs text-[#DC2626]">{errors.discount_percentage}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                Max Discount Cap (Optional, PHP)
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                disabled={disabled}
                value={reward.max_discount_amount_php ?? ''}
                onChange={(e) =>
                  onChange({
                    max_discount_amount_php: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="200.00"
                className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm tabular-nums text-[#14251F] dark:text-[#EDF4F0]"
              />
              {errors.max_discount_amount_php && (
                <p className="text-xs text-[#DC2626]">{errors.max_discount_amount_php}</p>
              )}
            </div>
          </>
        )}

        {(reward.reward_type === 'free_product' ||
          reward.reward_type === 'free_service' ||
          reward.reward_type === 'custom_reward') && (
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
              {reward.reward_type === 'free_product'
                ? 'Product / Item Details'
                : reward.reward_type === 'free_service'
                  ? 'Service Details'
                  : 'Custom Reward Details'}{' '}
              <span className="text-[#DC2626]">*</span>
            </label>
            <input
              type="text"
              disabled={disabled}
              value={reward.product_or_service_details}
              onChange={(e) => onChange({ product_or_service_details: e.target.value })}
              placeholder={
                reward.reward_type === 'free_product'
                  ? 'e.g. One 16oz Spanish Latte or Americano'
                  : reward.reward_type === 'free_service'
                    ? 'e.g. One standard haircut or wash & fold load'
                    : 'Describe what qualifies as the reward'
              }
              className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
            />
            {errors.product_or_service_details && (
              <p className="text-xs text-[#DC2626]">{errors.product_or_service_details}</p>
            )}
          </div>
        )}

        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Reward Description
          </label>
          <textarea
            rows={2}
            disabled={disabled}
            value={reward.reward_description}
            onChange={(e) => onChange({ reward_description: e.target.value })}
            placeholder="Short description shown to customers on the reward card."
            className="w-full p-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Reward Validity (Days after unlock)
          </label>
          <input
            type="number"
            min={1}
            disabled={disabled}
            value={reward.validity_days}
            onChange={(e) => onChange({ validity_days: Number(e.target.value) })}
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm tabular-nums text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          />
          {errors.validity_days && <p className="text-xs text-[#DC2626]">{errors.validity_days}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Minimum Purchase per Stamp (PHP)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#64748B]">₱</span>
            <input
              type="number"
              min={0}
              step="0.01"
              disabled={disabled}
              value={reward.minimum_purchase_php}
              onChange={(e) => onChange({ minimum_purchase_php: Number(e.target.value) })}
              className="w-full h-10 pl-7 pr-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm tabular-nums text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
            />
          </div>
          <p className="text-[11px] text-[#64748B] tabular-nums">
            Set 0 for no minimum ({formatPhp(reward.minimum_purchase_php || 0)}).
          </p>
          {errors.minimum_purchase_php && (
            <p className="text-xs text-[#DC2626]">{errors.minimum_purchase_php}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Eligible Products / Services
          </label>
          <input
            type="text"
            disabled={disabled}
            value={reward.eligible_items}
            onChange={(e) => onChange({ eligible_items: e.target.value })}
            placeholder="e.g. All handcrafted espresso drinks"
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Excluded Products / Services
          </label>
          <input
            type="text"
            disabled={disabled}
            value={reward.excluded_items}
            onChange={(e) => onChange({ excluded_items: e.target.value })}
            placeholder="e.g. Bottled water, promo bundles"
            className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            Terms &amp; Conditions
          </label>
          <textarea
            rows={3}
            disabled={disabled}
            value={reward.terms_and_conditions}
            onChange={(e) => onChange({ terms_and_conditions: e.target.value })}
            placeholder="e.g. Valid for dine-in and takeout only. Non-transferable and not convertible to cash."
            className="w-full p-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-60"
          />
        </div>
      </div>
    </div>
  );
}
