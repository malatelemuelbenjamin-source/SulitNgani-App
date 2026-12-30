import type {
  LoyaltyCardDesign,
  RewardConfiguration,
  StampConfiguration,
  StampIconKey,
  StampShape,
} from '@/src/types/loyalty';

export interface CardThemePreset {
  id: string;
  name: string;
  description: string;
  isPremium?: boolean;
  design: Omit<
    LoyaltyCardDesign,
    'theme_id' | 'use_business_logo' | 'campaign_logo_url' | 'card_title' | 'card_subtitle' | 'reward_label'
  >;
  stampColors: Pick<
    StampConfiguration,
    'empty_color' | 'collected_color' | 'border_color' | 'icon_color'
  >;
}

/**
 * Design presets only — never seeded as fake campaigns.
 */
export const CARD_THEME_PRESETS: CardThemePreset[] = [
  {
    id: 'sulitngani_emerald',
    name: 'SulitNgani Emerald',
    description: 'Signature emerald with warm gold accents.',
    design: {
      background_color: '#087F5B',
      secondary_color: '#052E26',
      text_color: '#FFFFFF',
      accent_color: '#F5B942',
      border_color: '#064E3B',
      background_style: 'gradient',
      corner_radius: 'lg',
      logo_placement: 'left',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: 'rgba(255,255,255,0.16)',
      collected_color: '#F5B942',
      border_color: 'rgba(255,255,255,0.35)',
      icon_color: '#052E26',
    },
  },
  {
    id: 'premium_gold',
    name: 'Premium Gold',
    description: 'Warm amber gold paired with deep espresso ink.',
    isPremium: true,
    design: {
      background_color: '#F5B942',
      secondary_color: '#D9911E',
      text_color: '#1A1405',
      accent_color: '#064E3B',
      border_color: '#C78A18',
      background_style: 'gradient',
      corner_radius: 'lg',
      logo_placement: 'left',
      stamp_area_appearance: 'surface',
    },
    stampColors: {
      empty_color: '#FEF3C7',
      collected_color: '#064E3B',
      border_color: '#D97706',
      icon_color: '#FFFFFF',
    },
  },
  {
    id: 'midnight_navy',
    name: 'Midnight Navy',
    description: 'Crisp corporate navy suited for modern retail.',
    design: {
      background_color: '#0F172A',
      secondary_color: '#1E293B',
      text_color: '#F8FAFC',
      accent_color: '#38BDF8',
      border_color: '#334155',
      background_style: 'gradient',
      corner_radius: 'lg',
      logo_placement: 'left',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: 'rgba(255,255,255,0.1)',
      collected_color: '#38BDF8',
      border_color: 'rgba(148,163,184,0.4)',
      icon_color: '#0F172A',
    },
  },
  {
    id: 'modern_lavender',
    name: 'Modern Lavender',
    description: 'Refined plum-lavender palette for salons & studios.',
    isPremium: true,
    design: {
      background_color: '#5B21B6',
      secondary_color: '#3B0764',
      text_color: '#FAF5FF',
      accent_color: '#FDE68A',
      border_color: '#7C3AED',
      background_style: 'gradient',
      corner_radius: 'xl',
      logo_placement: 'center',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: 'rgba(255,255,255,0.16)',
      collected_color: '#FDE68A',
      border_color: 'rgba(255,255,255,0.35)',
      icon_color: '#3B0764',
    },
  },
  {
    id: 'sunset_orange',
    name: 'Sunset Orange',
    description: 'Energetic warm coral-orange for bakeries & cafés.',
    design: {
      background_color: '#C2410C',
      secondary_color: '#7C2D12',
      text_color: '#FFFFFF',
      accent_color: '#FDE047',
      border_color: '#EA580C',
      background_style: 'pattern',
      corner_radius: 'lg',
      logo_placement: 'left',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: 'rgba(255,255,255,0.16)',
      collected_color: '#FDE047',
      border_color: 'rgba(255,255,255,0.35)',
      icon_color: '#7C2D12',
    },
  },
  {
    id: 'classic_white',
    name: 'Classic White',
    description: 'Minimal monochrome card with emerald marks.',
    design: {
      background_color: '#FFFFFF',
      secondary_color: '#F1F5F3',
      text_color: '#14251F',
      accent_color: '#087F5B',
      border_color: '#CBD5E1',
      background_style: 'solid',
      corner_radius: 'md',
      logo_placement: 'left',
      stamp_area_appearance: 'bordered',
    },
    stampColors: {
      empty_color: '#F8FAFC',
      collected_color: '#087F5B',
      border_color: '#CBD5E1',
      icon_color: '#FFFFFF',
    },
  },
  {
    id: 'elegant_black',
    name: 'Elegant Black',
    description: 'High-contrast obsidian finish with gold stamps.',
    isPremium: true,
    design: {
      background_color: '#111827',
      secondary_color: '#030712',
      text_color: '#F9FAFB',
      accent_color: '#F5B942',
      border_color: '#374151',
      background_style: 'pattern',
      corner_radius: 'md',
      logo_placement: 'left',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: 'rgba(255,255,255,0.08)',
      collected_color: '#F5B942',
      border_color: 'rgba(245,185,66,0.45)',
      icon_color: '#111827',
    },
  },
  {
    id: 'ocean_blue',
    name: 'Ocean Blue',
    description: 'Fresh island coastal blue inspired by Marinduque.',
    design: {
      background_color: '#0369A1',
      secondary_color: '#0C4A6E',
      text_color: '#F0F9FF',
      accent_color: '#FDE68A',
      border_color: '#0284C7',
      background_style: 'gradient',
      corner_radius: 'lg',
      logo_placement: 'left',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: 'rgba(255,255,255,0.16)',
      collected_color: '#FDE68A',
      border_color: 'rgba(255,255,255,0.35)',
      icon_color: '#0C4A6E',
    },
  },
  {
    id: 'fresh_mint',
    name: 'Fresh Mint',
    description: 'Airy mint surface with deep forest typography.',
    design: {
      background_color: '#D1FAE5',
      secondary_color: '#A7F3D0',
      text_color: '#052E26',
      accent_color: '#087F5B',
      border_color: '#6EE7B7',
      background_style: 'solid',
      corner_radius: 'xl',
      logo_placement: 'left',
      stamp_area_appearance: 'surface',
    },
    stampColors: {
      empty_color: '#ECFDF5',
      collected_color: '#087F5B',
      border_color: '#34D399',
      icon_color: '#FFFFFF',
    },
  },
  {
    id: 'custom',
    name: 'Custom Theme',
    description: 'Set your own brand HEX colors freely.',
    isPremium: true,
    design: {
      background_color: '#064E3B',
      secondary_color: '#052E26',
      text_color: '#FFFFFF',
      accent_color: '#F5B942',
      border_color: '#087F5B',
      background_style: 'solid',
      corner_radius: 'lg',
      logo_placement: 'left',
      stamp_area_appearance: 'tinted',
    },
    stampColors: {
      empty_color: '#134E4A',
      collected_color: '#F5B942',
      border_color: '#0F766E',
      icon_color: '#052E26',
    },
  },
];

export const STAMP_COUNT_PRESETS = [5, 6, 8, 10, 12, 15, 20] as const;
export const MIN_STAMP_COUNT = 3;
export const MAX_STAMP_COUNT = 30;

export const STAMP_ICON_OPTIONS: Array<{ key: StampIconKey; label: string }> = [
  { key: 'check', label: 'Check mark' },
  { key: 'star', label: 'Star' },
  { key: 'heart', label: 'Heart' },
  { key: 'coffee', label: 'Coffee cup' },
  { key: 'shopping_bag', label: 'Shopping bag' },
  { key: 'gift', label: 'Gift' },
  { key: 'crown', label: 'Crown' },
  { key: 'leaf', label: 'Leaf' },
  { key: 'bread', label: 'Bread' },
  { key: 'utensils', label: 'Utensils' },
  { key: 'sparkles', label: 'Sparkles' },
  { key: 'business_logo', label: 'Business logo' },
];

export const STAMP_SHAPE_OPTIONS: Array<{ key: StampShape; label: string }> = [
  { key: 'circle', label: 'Circle' },
  { key: 'rounded_square', label: 'Rounded square' },
  { key: 'square', label: 'Square' },
  { key: 'hexagon', label: 'Hexagon' },
];

export function createDefaultCardDesign(businessLogoUrl?: string | null): LoyaltyCardDesign {
  const preset = CARD_THEME_PRESETS[0];
  return {
    theme_id: preset.id,
    use_business_logo: Boolean(businessLogoUrl),
    campaign_logo_url: null,
    card_title: 'Digital Loyalty Card',
    card_subtitle: 'Collect stamps on every qualifying visit',
    reward_label: 'Reward',
    ...preset.design,
  };
}

export function createDefaultStampConfig(): StampConfiguration {
  const preset = CARD_THEME_PRESETS[0];
  return {
    stamp_count: 10,
    icon: 'check',
    shape: 'circle',
    ...preset.stampColors,
    size: 'md',
    spacing: 'normal',
    grid_layout: 'auto',
    show_numbers: false,
  };
}

export function createDefaultRewardConfig(requiredStamps = 10): RewardConfiguration {
  return {
    reward_name: '',
    reward_description: '',
    required_stamps: requiredStamps,
    reward_type: 'free_product',
    terms_and_conditions: '',
    validity_days: 30,
    minimum_purchase_php: 0,
    eligible_items: '',
    excluded_items: '',
    discount_amount_php: null,
    discount_percentage: null,
    max_discount_amount_php: null,
    product_or_service_details: '',
  };
}
