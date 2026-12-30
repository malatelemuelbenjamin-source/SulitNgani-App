import type {
  DiscountCalculationResult,
  DiscountConfig,
  PromotionCampaignType,
} from '@/src/types/promotion';

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatPhp(amount: number): string {
  return `PHP ${roundCurrency(amount).toLocaleString('en-PH', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDiscountLabel(
  promotionType: PromotionCampaignType,
  config: DiscountConfig
): string {
  if (promotionType === 'buy_one_take_one') {
    return 'Buy 1, Get 1 Free';
  }
  if (promotionType === 'free_item') {
    return config.free_item_description?.trim()
      ? `Free: ${config.free_item_description.trim()}`
      : 'Free Item';
  }
  if (config.discount_percentage && config.discount_percentage > 0) {
    const base = `${roundCurrency(config.discount_percentage)}% OFF`;
    if (config.maximum_discount_amount && config.maximum_discount_amount > 0) {
      return `${base} (up to ${formatPhp(config.maximum_discount_amount)})`;
    }
    return base;
  }
  if (config.fixed_discount_amount && config.fixed_discount_amount > 0) {
    if (config.minimum_purchase_amount && config.minimum_purchase_amount > 0) {
      return `${formatPhp(config.fixed_discount_amount)} OFF min. ${formatPhp(config.minimum_purchase_amount)}`;
    }
    return `${formatPhp(config.fixed_discount_amount)} OFF`;
  }
  if (config.free_item_description?.trim()) {
    return `Free: ${config.free_item_description.trim()}`;
  }
  return 'Special Offer';
}

export function requiresPurchaseAmount(
  promotionType: PromotionCampaignType,
  config: DiscountConfig
): boolean {
  if (promotionType === 'free_item' || promotionType === 'buy_one_take_one') {
    return Boolean(config.minimum_purchase_amount && config.minimum_purchase_amount > 0);
  }
  if (promotionType === 'percentage_discount' || promotionType === 'minimum_purchase') {
    return true;
  }
  if (config.discount_percentage && config.discount_percentage > 0) {
    return true;
  }
  if (config.minimum_purchase_amount && config.minimum_purchase_amount > 0) {
    return true;
  }
  return Boolean(config.fixed_discount_amount && config.fixed_discount_amount > 0);
}

/**
 * Validates discount configuration rules before saving or publishing a promotion.
 */
export function validateDiscountConfig(
  promotionType: PromotionCampaignType,
  config: DiscountConfig
): string[] {
  const errors: string[] = [];

  if (config.discount_percentage !== null) {
    if (Number.isNaN(config.discount_percentage) || config.discount_percentage <= 0 || config.discount_percentage > 100) {
      errors.push('Discount percentage must be greater than 0 and no more than 100%.');
    }
  }
  if (config.fixed_discount_amount !== null) {
    if (Number.isNaN(config.fixed_discount_amount) || config.fixed_discount_amount <= 0) {
      errors.push('Fixed discount amount must be greater than PHP 0.');
    }
  }
  if (config.minimum_purchase_amount !== null) {
    if (Number.isNaN(config.minimum_purchase_amount) || config.minimum_purchase_amount < 0) {
      errors.push('Minimum purchase amount cannot be negative.');
    }
  }
  if (config.maximum_discount_amount !== null) {
    if (Number.isNaN(config.maximum_discount_amount) || config.maximum_discount_amount <= 0) {
      errors.push('Maximum discount cap must be greater than PHP 0.');
    }
  }
  if (
    config.fixed_discount_amount !== null &&
    config.minimum_purchase_amount !== null &&
    config.minimum_purchase_amount > 0 &&
    config.fixed_discount_amount > config.minimum_purchase_amount
  ) {
    errors.push('Fixed discount amount cannot exceed the minimum purchase amount.');
  }

  if (promotionType === 'percentage_discount' && (!config.discount_percentage || config.discount_percentage <= 0)) {
    errors.push('Percentage discount promotions require a discount percentage (1–100%).');
  }
  if (promotionType === 'fixed_discount' && (!config.fixed_discount_amount || config.fixed_discount_amount <= 0)) {
    errors.push('Fixed amount discount promotions require a PHP discount amount.');
  }
  if (promotionType === 'free_item' && !config.free_item_description?.trim()) {
    errors.push('Free item promotions require a free item description.');
  }
  if (promotionType === 'minimum_purchase') {
    if (!config.minimum_purchase_amount || config.minimum_purchase_amount <= 0) {
      errors.push('Minimum purchase offers require a minimum purchase amount.');
    }
    if (
      (!config.fixed_discount_amount || config.fixed_discount_amount <= 0) &&
      (!config.discount_percentage || config.discount_percentage <= 0) &&
      !config.free_item_description?.trim()
    ) {
      errors.push('Minimum purchase offers require a discount percentage, fixed discount, or free item.');
    }
  }

  return errors;
}

/**
 * Centralized Phase 8 discount calculator.
 * Consistent PHP 2-decimal rounding, never produces negative final amounts,
 * never invents prices for free item / BOGO offers.
 */
export function calculateCouponDiscount(params: {
  promotionType: PromotionCampaignType;
  config: DiscountConfig;
  purchaseAmount: number | null;
}): DiscountCalculationResult {
  const { promotionType, config } = params;
  const label = formatDiscountLabel(promotionType, config);
  const isFreeItem =
    (promotionType === 'free_item' || promotionType === 'buy_one_take_one') &&
    !config.discount_percentage &&
    !config.fixed_discount_amount;

  const purchase =
    params.purchaseAmount !== null && params.purchaseAmount !== undefined
      ? roundCurrency(Number(params.purchaseAmount))
      : null;

  if (purchase !== null && (Number.isNaN(purchase) || purchase < 0)) {
    return {
      eligible: false,
      reason: 'Purchase amount cannot be negative.',
      purchase_amount: purchase,
      discount_amount: 0,
      final_amount: null,
      discount_label: label,
      is_free_item: isFreeItem,
      cap_applied: false,
    };
  }

  const minPurchase = config.minimum_purchase_amount ?? 0;
  if (minPurchase > 0) {
    if (purchase === null) {
      return {
        eligible: false,
        reason: `Enter the purchase amount. Minimum purchase required is ${formatPhp(minPurchase)}.`,
        purchase_amount: null,
        discount_amount: 0,
        final_amount: null,
        discount_label: label,
        is_free_item: isFreeItem,
        cap_applied: false,
      };
    }
    if (purchase < minPurchase) {
      return {
        eligible: false,
        reason: `Purchase amount (${formatPhp(purchase)}) is below the minimum requirement of ${formatPhp(minPurchase)}.`,
        purchase_amount: purchase,
        discount_amount: 0,
        final_amount: purchase,
        discount_label: label,
        is_free_item: isFreeItem,
        cap_applied: false,
      };
    }
  }

  // Free item / BOGO offers do not invent a monetary price
  if (isFreeItem) {
    return {
      eligible: true,
      reason: null,
      purchase_amount: purchase,
      discount_amount: 0,
      final_amount: purchase,
      discount_label: label,
      is_free_item: true,
      cap_applied: false,
    };
  }

  let discount = 0;
  let capApplied = false;

  if (config.discount_percentage && config.discount_percentage > 0) {
    if (purchase === null || purchase <= 0) {
      return {
        eligible: false,
        reason: 'Enter the verified purchase amount greater than PHP 0 to calculate the percentage discount.',
        purchase_amount: purchase,
        discount_amount: 0,
        final_amount: purchase,
        discount_label: label,
        is_free_item: false,
        cap_applied: false,
      };
    }
    discount = roundCurrency((purchase * config.discount_percentage) / 100);
    if (config.maximum_discount_amount && config.maximum_discount_amount > 0 && discount > config.maximum_discount_amount) {
      discount = roundCurrency(config.maximum_discount_amount);
      capApplied = true;
    }
  } else if (config.fixed_discount_amount && config.fixed_discount_amount > 0) {
    if (purchase === null || purchase <= 0) {
      return {
        eligible: false,
        reason: 'Enter the verified purchase amount to apply this fixed discount.',
        purchase_amount: purchase,
        discount_amount: 0,
        final_amount: purchase,
        discount_label: label,
        is_free_item: false,
        cap_applied: false,
      };
    }
    if (config.fixed_discount_amount > purchase) {
      return {
        eligible: false,
        reason: `Fixed discount (${formatPhp(config.fixed_discount_amount)}) cannot exceed the purchase amount (${formatPhp(purchase)}).`,
        purchase_amount: purchase,
        discount_amount: 0,
        final_amount: purchase,
        discount_label: label,
        is_free_item: false,
        cap_applied: false,
      };
    }
    discount = roundCurrency(config.fixed_discount_amount);
    if (config.maximum_discount_amount && config.maximum_discount_amount > 0 && discount > config.maximum_discount_amount) {
      discount = roundCurrency(config.maximum_discount_amount);
      capApplied = true;
    }
  }

  // Final safety clamps: never exceed purchase, never negative final amount
  if (purchase !== null) {
    discount = Math.min(discount, purchase);
    const finalAmount = Math.max(0, roundCurrency(purchase - discount));
    return {
      eligible: true,
      reason: null,
      purchase_amount: purchase,
      discount_amount: discount,
      final_amount: finalAmount,
      discount_label: label,
      is_free_item: false,
      cap_applied: capApplied,
    };
  }

  return {
    eligible: true,
    reason: null,
    purchase_amount: null,
    discount_amount: 0,
    final_amount: null,
    discount_label: label,
    is_free_item: false,
    cap_applied: capApplied,
  };
}
