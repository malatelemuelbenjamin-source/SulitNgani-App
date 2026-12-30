export const APP_NAME = 'SulitNgani';
export const APP_TAGLINE = 'Ang Bawat Bili, May Reward!';
export const APP_SECONDARY_TAGLINE = 'Digital Loyalty Cards for Local Businesses.';

export const DEFAULT_PROVINCE = 'Marinduque';
export const DEFAULT_COUNTRY = 'Philippines';

export const MARINDUQUE_MUNICIPALITIES = [
  'Boac',
  'Gasan',
  'Buenavista',
  'Mogpog',
  'Santa Cruz',
  'Torrijos',
] as const;

export type MarinduqueMunicipality = (typeof MARINDUQUE_MUNICIPALITIES)[number];

/**
 * Location structure designed to scale nationwide across Philippine provinces.
 */
export const SUPPORTED_LOCATIONS = [
  {
    province: 'Marinduque',
    country: 'Philippines',
    municipalities: MARINDUQUE_MUNICIPALITIES,
  },
] as const;

export const BUSINESS_CATEGORIES = [
  'Coffee Shops',
  'Bakeries',
  'Restaurants',
  'Retail Stores',
  'Barber Shops',
  'Beauty Salons',
  'Laundry Shops',
  'Water Refilling Stations',
  'Local Food Businesses',
  'Small and Medium Enterprises',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const MAX_LOGO_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_LOGO_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const STORAGE_BUCKETS = {
  businessLogos: 'business-logos',
} as const;

export const THEME_STORAGE_KEY = 'sulitngani-theme';
export const LANGUAGE_STORAGE_KEY = 'sulitngani-language';

export const BRAND_IMAGES = {
  cafeCounter: '/src/assets/images/local_cafe_counter_1798608790485.jpg',
  bakeryDisplay: '/src/assets/images/local_bakery_display_1798608791307.jpg',
} as const;
