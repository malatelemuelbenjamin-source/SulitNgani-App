import {
  MAX_STAMP_COUNT,
  MIN_STAMP_COUNT,
} from '@/src/config/loyaltyThemes';
import type {
  LoyaltyCampaign,
  LoyaltyCampaignInput,
  LoyaltyCampaignStatus,
  LoyaltyCardDesign,
  RewardConfiguration,
  StampConfiguration,
} from '@/src/types/loyalty';

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function sanitizePlainText(input: string, maxLen = 500): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isValidHexColor(value: string): boolean {
  return HEX_COLOR_REGEX.test(value.trim());
}

export function formatPhp(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim();
  if (!HEX_COLOR_REGEX.test(clean)) return null;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return [r, g, b];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Returns WCAG 2.1 contrast ratio between two HEX colors (1–21).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 21;
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function formatManilaDateRange(
  startsAt: string | null,
  endsAt: string | null,
  noExpiration: boolean
): string {
  const fmt = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Invalid date';
    return new Intl.DateTimeFormat('en-PH', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  };
  const start = startsAt ? fmt(startsAt) : 'Upon publish';
  if (noExpiration || !endsAt) return `Starts ${start} · No expiration`;
  return `${start} – ${fmt(endsAt)}`;
}

/**
 * Consistently derives 'expired' status from UTC timestamps.
 */
export function resolveEffectiveStatus(
  campaign: Pick<LoyaltyCampaign, 'status' | 'ends_at' | 'no_expiration'>,
  nowMs: number = Date.now()
): LoyaltyCampaignStatus {
  if (campaign.status === 'archived' || campaign.status === 'draft') {
    return campaign.status;
  }
  if (!campaign.no_expiration && campaign.ends_at) {
    const endMs = new Date(campaign.ends_at).getTime();
    if (!Number.isNaN(endMs) && endMs < nowMs) {
      return 'expired';
    }
  }
  return campaign.status;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateStep1Info(
  input: Pick<LoyaltyCampaignInput, 'name' | 'description' | 'internal_ref' | 'no_expiration' | 'starts_at' | 'ends_at'>,
  existingRefs: string[]
): ValidationResult {
  const errors: Record<string, string> = {};
  const cleanName = sanitizePlainText(input.name, 120);
  if (cleanName.length < 3) {
    errors.name = 'Campaign name must be at least 3 characters.';
  } else if (cleanName.length > 80) {
    errors.name = 'Campaign name must be 80 characters or fewer.';
  }

  if (input.description.trim().length > 400) {
    errors.description = 'Description must be 400 characters or fewer.';
  }

  if (input.internal_ref && input.internal_ref.trim()) {
    const cleanRef = input.internal_ref.trim().toUpperCase();
    if (cleanRef.length > 40) {
      errors.internal_ref = 'Internal reference must be 40 characters or fewer.';
    } else if (!/^[A-Z0-9_-]+$/.test(cleanRef)) {
      errors.internal_ref = 'Use only letters, numbers, hyphens, or underscores.';
    } else if (existingRefs.some((r) => r.toUpperCase() === cleanRef)) {
      errors.internal_ref = `Reference "${cleanRef}" is already used by another campaign.`;
    }
  }

  let startMs: number | null = null;
  if (input.starts_at) {
    startMs = new Date(input.starts_at).getTime();
    if (Number.isNaN(startMs)) {
      errors.starts_at = 'Please enter a valid start date.';
    }
  }

  if (!input.no_expiration) {
    if (!input.ends_at) {
      errors.ends_at = 'Select an end date or turn on "No expiration".';
    } else {
      const endMs = new Date(input.ends_at).getTime();
      if (Number.isNaN(endMs)) {
        errors.ends_at = 'Please enter a valid end date.';
      } else if (startMs !== null && !Number.isNaN(startMs) && endMs < startMs) {
        errors.ends_at = 'End date cannot be earlier than the start date.';
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateStep2Branding(design: LoyaltyCardDesign): ValidationResult {
  const errors: Record<string, string> = {};
  if (!design.card_title.trim()) {
    errors.card_title = 'Card title is required.';
  }
  const colorFields: Array<[keyof LoyaltyCardDesign, string]> = [
    ['background_color', 'Background color'],
    ['secondary_color', 'Secondary color'],
    ['text_color', 'Text color'],
    ['accent_color', 'Accent color'],
    ['border_color', 'Border color'],
  ];
  for (const [key, label] of colorFields) {
    const val = String(design[key] ?? '');
    if (!isValidHexColor(val)) {
      errors[key] = `${label} must be a valid 6-digit HEX color (e.g. #087F5B).`;
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateStep3Stamps(stamp: StampConfiguration): ValidationResult {
  const errors: Record<string, string> = {};
  if (
    !Number.isInteger(stamp.stamp_count) ||
    stamp.stamp_count < MIN_STAMP_COUNT ||
    stamp.stamp_count > MAX_STAMP_COUNT
  ) {
    errors.stamp_count = `Stamp count must be a whole number between ${MIN_STAMP_COUNT} and ${MAX_STAMP_COUNT}.`;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateStep4Reward(
  reward: RewardConfiguration,
  stampCount: number
): ValidationResult {
  const errors: Record<string, string> = {};
  if (reward.reward_name.trim().length < 2) {
    errors.reward_name = 'Reward name is required (at least 2 characters).';
  }
  if (reward.required_stamps !== stampCount) {
    errors.required_stamps = `Required stamps (${reward.required_stamps}) must match your stamp design (${stampCount}).`;
  }
  if (!Number.isFinite(reward.validity_days) || reward.validity_days <= 0) {
    errors.validity_days = 'Validity period must be a positive number of days.';
  }
  if (!Number.isFinite(reward.minimum_purchase_php) || reward.minimum_purchase_php < 0) {
    errors.minimum_purchase_php = 'Minimum purchase cannot be negative.';
  }
  if (reward.reward_type === 'fixed_discount') {
    if (!reward.discount_amount_php || !Number.isFinite(reward.discount_amount_php) || reward.discount_amount_php <= 0) {
      errors.discount_amount_php = 'Fixed discount amount must be greater than ₱0.00.';
    }
  }
  if (reward.reward_type === 'percentage_discount') {
    if (
      reward.discount_percentage === null ||
      !Number.isFinite(reward.discount_percentage) ||
      reward.discount_percentage < 1 ||
      reward.discount_percentage > 100
    ) {
      errors.discount_percentage = 'Discount percentage must be between 1% and 100%.';
    }
    if (
      reward.max_discount_amount_php !== null &&
      (!Number.isFinite(reward.max_discount_amount_php) || reward.max_discount_amount_php <= 0)
    ) {
      errors.max_discount_amount_php = 'Maximum discount cap must be positive when set.';
    }
  }
  if (
    (reward.reward_type === 'free_product' ||
      reward.reward_type === 'free_service' ||
      reward.reward_type === 'custom_reward') &&
    !reward.product_or_service_details.trim() &&
    !reward.reward_description.trim()
  ) {
    errors.product_or_service_details = 'Describe what the customer receives for this reward.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateStep5Branches(branchIds: string[], activeBranchIds: string[]): ValidationResult {
  const errors: Record<string, string> = {};
  if (branchIds.length === 0) {
    errors.branch_ids = 'Assign at least one active branch to publish this campaign.';
    return { valid: false, errors };
  }
  const hasInactive = branchIds.some((id) => !activeBranchIds.includes(id));
  if (hasInactive) {
    errors.branch_ids = 'Inactive or invalid branches cannot be assigned to published campaigns.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateFullCampaignForPublish(
  input: LoyaltyCampaignInput,
  existingRefs: string[],
  activeBranchIds: string[]
): ValidationResult {
  const s1 = validateStep1Info(input, existingRefs);
  const s2 = validateStep2Branding(input.design_config);
  const s3 = validateStep3Stamps(input.stamp_config);
  const s4 = validateStep4Reward(input.reward_config, input.stamp_config.stamp_count);
  const s5 = validateStep5Branches(input.branch_ids, activeBranchIds);
  const errors = { ...s1.errors, ...s2.errors, ...s3.errors, ...s4.errors, ...s5.errors };
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Checks whether a material reward or stamp change occurred compared to a published version.
 */
export function hasMaterialRuleChanges(
  existing: LoyaltyCampaign,
  next: LoyaltyCampaignInput
): boolean {
  if (existing.required_stamps !== next.stamp_config.stamp_count) return true;
  const a = existing.reward_config;
  const b = next.reward_config;
  return (
    a.reward_type !== b.reward_type ||
    a.discount_amount_php !== b.discount_amount_php ||
    a.discount_percentage !== b.discount_percentage ||
    a.max_discount_amount_php !== b.max_discount_amount_php ||
    a.minimum_purchase_php !== b.minimum_purchase_php ||
    a.validity_days !== b.validity_days ||
    a.eligible_items.trim() !== b.eligible_items.trim() ||
    a.excluded_items.trim() !== b.excluded_items.trim()
  );
}
