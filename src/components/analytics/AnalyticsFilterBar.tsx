import { useEffect, useState } from 'react';
import { Calendar, Filter, RotateCcw } from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Select } from '@/src/components/ui/FormControls';
import {
  ANALYTICS_DATE_PRESET_LABELS,
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsDatePreset,
  type AnalyticsFilterState,
} from '@/src/types/analytics';
import type { LoyaltyCampaign } from '@/src/types/loyalty';
import type { PromotionalCampaign, PromotionCampaignType } from '@/src/types/promotion';
import { resolveManilaDateRange } from '@/src/services/analytics/analyticsService';

const PROMO_TYPE_LABELS: Array<{ value: 'all' | PromotionCampaignType; label: string }> = [
  { value: 'all', label: 'All Promotion Types' },
  { value: 'percentage_discount', label: 'Percentage Discount' },
  { value: 'fixed_discount', label: 'Fixed Discount' },
  { value: 'free_item', label: 'Free Item' },
  { value: 'buy_one_take_one', label: 'Buy 1 Take 1' },
  { value: 'minimum_purchase', label: 'Minimum Purchase' },
  { value: 'special_member', label: 'Special Member' },
  { value: 'limited_time', label: 'Limited Time' },
  { value: 'referral_promotion', label: 'Referral Promotion' },
];

export interface AnalyticsFilterBarProps {
  filters: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
  branches?: Array<{ id: string; branch_name: string }>;
  campaigns?: LoyaltyCampaign[];
  promotions?: PromotionalCampaign[];
  showBranch?: boolean;
  showCampaign?: boolean;
  showPromotion?: boolean;
  showRewardType?: boolean;
  showPromotionType?: boolean;
  showGranularity?: boolean;
  className?: string;
}

export function AnalyticsFilterBar({
  filters,
  onChange,
  branches = [],
  campaigns = [],
  promotions = [],
  showBranch = true,
  showCampaign = false,
  showPromotion = false,
  showRewardType = false,
  showPromotionType = false,
  showGranularity = true,
  className,
}: AnalyticsFilterBarProps) {
  const [customStart, setCustomStart] = useState(filters.customStartDate || '');
  const [customEnd, setCustomEnd] = useState(filters.customEndDate || '');
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    setCustomStart(filters.customStartDate || '');
    setCustomEnd(filters.customEndDate || '');
  }, [filters.customStartDate, filters.customEndDate]);

  const handlePresetChange = (preset: AnalyticsDatePreset) => {
    setDateError(null);
    if (preset === 'custom') {
      const fallback = resolveManilaDateRange('last_30_days');
      const s = customStart || fallback.startDate;
      const e = customEnd || fallback.endDate;
      setCustomStart(s);
      setCustomEnd(e);
      onChange({ ...filters, datePreset: 'custom', customStartDate: s, customEndDate: e });
      return;
    }
    onChange({ ...filters, datePreset: preset });
  };

  const applyCustomRange = () => {
    try {
      resolveManilaDateRange('custom', customStart, customEnd);
      setDateError(null);
      onChange({
        ...filters,
        datePreset: 'custom',
        customStartDate: customStart,
        customEndDate: customEnd,
      });
    } catch (err) {
      setDateError(err instanceof Error ? err.message : 'Invalid custom date range.');
    }
  };

  const activeFilterCount =
    (filters.branchId !== 'all' ? 1 : 0) +
    (filters.campaignId !== 'all' ? 1 : 0) +
    (filters.promotionId !== 'all' ? 1 : 0) +
    (filters.rewardType !== 'all' ? 1 : 0) +
    (filters.promotionType !== 'all' ? 1 : 0) +
    (filters.datePreset !== DEFAULT_ANALYTICS_FILTERS.datePreset ? 1 : 0);

  return (
    <Card className={`p-4 space-y-3 print:hidden ${className || ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          <Filter className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" aria-hidden="true" />
          <span>Analytics Filters</span>
          {activeFilterCount > 0 && (
            <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#A7F3D0] bg-[#D1FAE5] dark:bg-[#1A3B2E] px-1.5 py-0.5 rounded-[6px] tabular-nums">
              {activeFilterCount} active
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94ABA0]">
            <Calendar className="w-3 h-3" aria-hidden="true" />
            Timezone: Asia/Manila (UTC+8)
          </span>
          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateError(null);
                onChange({ ...DEFAULT_ANALYTICS_FILTERS });
              }}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Select
          label="Date Range"
          value={filters.datePreset}
          onChange={(e) => handlePresetChange(e.target.value as AnalyticsDatePreset)}
          options={(Object.keys(ANALYTICS_DATE_PRESET_LABELS) as AnalyticsDatePreset[]).map((key) => ({
            value: key,
            label: ANALYTICS_DATE_PRESET_LABELS[key],
          }))}
        />

        {showBranch && (
          <Select
            label="Branch"
            value={filters.branchId}
            onChange={(e) => onChange({ ...filters, branchId: e.target.value })}
            options={[
              { value: 'all', label: `All Authorized Branches (${branches.length})` },
              ...branches.map((b) => ({ value: b.id, label: b.branch_name })),
            ]}
          />
        )}

        {showCampaign && (
          <Select
            label="Loyalty Campaign"
            value={filters.campaignId}
            onChange={(e) => onChange({ ...filters, campaignId: e.target.value })}
            options={[
              { value: 'all', label: 'All Campaigns' },
              ...campaigns.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        )}

        {showRewardType && (
          <Select
            label="Reward Type"
            value={filters.rewardType}
            onChange={(e) =>
              onChange({ ...filters, rewardType: e.target.value as AnalyticsFilterState['rewardType'] })
            }
            options={[
              { value: 'all', label: 'All Reward Types' },
              { value: 'free_product', label: 'Free Product' },
              { value: 'free_service', label: 'Free Service' },
              { value: 'fixed_discount', label: 'Fixed Discount' },
              { value: 'percentage_discount', label: 'Percentage Discount' },
              { value: 'custom_reward', label: 'Custom Reward' },
            ]}
          />
        )}

        {showPromotion && (
          <Select
            label="Promotion"
            value={filters.promotionId}
            onChange={(e) => onChange({ ...filters, promotionId: e.target.value })}
            options={[
              { value: 'all', label: 'All Promotions' },
              ...promotions.map((p) => ({ value: p.id, label: p.title })),
            ]}
          />
        )}

        {showPromotionType && (
          <Select
            label="Coupon / Promo Type"
            value={filters.promotionType}
            onChange={(e) =>
              onChange({
                ...filters,
                promotionType: e.target.value as AnalyticsFilterState['promotionType'],
              })
            }
            options={PROMO_TYPE_LABELS}
          />
        )}

        {showGranularity && (
          <Select
            label="Trend Grouping"
            value={filters.granularity}
            onChange={(e) =>
              onChange({ ...filters, granularity: e.target.value as 'day' | 'week' | 'month' })
            }
            options={[
              { value: 'day', label: 'Daily' },
              { value: 'week', label: 'Weekly' },
              { value: 'month', label: 'Monthly' },
            ]}
          />
        )}
      </div>

      {filters.datePreset === 'custom' && (
        <div className="pt-2 border-t border-[#EEF2EF] dark:border-[#1E312A] flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                Start Date (Manila)
              </span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C453B] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                End Date (Manila)
              </span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-[#CBD5E1] dark:border-[#2C453B] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
              />
            </label>
          </div>
          <Button variant="primary" size="sm" onClick={applyCustomRange}>
            Apply Dates
          </Button>
        </div>
      )}
      {dateError && (
        <p className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]" role="alert">
          {dateError}
        </p>
      )}
    </Card>
  );
}
