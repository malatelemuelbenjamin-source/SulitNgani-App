import type { SubscriptionPlanId } from '@/src/types/database';

export interface PlanDefinition {
  id: SubscriptionPlanId;
  name: string;
  audience: string;
  priceMonthly: string;
  billingNote: string;
  maxBranches: number;
  maxPrograms: number;
  maxPromotions: number;
  features: string[];
}

export const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For single-shop local businesses',
    priceMonthly: '₱0',
    billingNote: 'Free foundation plan',
    maxBranches: 1,
    maxPrograms: 2,
    maxPromotions: 2,
    features: [
      '1 business branch location',
      'Up to 2 active loyalty card programs',
      'QR member stamping & reward vouchers',
      'Basic activity summary',
    ],
  },
  {
    id: 'growth',
    name: 'Local Growth',
    audience: 'For growing neighborhood shops',
    priceMonthly: '₱299',
    billingNote: 'Planned monthly pricing · Preview only',
    maxBranches: 3,
    maxPrograms: 6,
    maxPromotions: 10,
    features: [
      'Up to 3 branches across Marinduque',
      'Up to 6 active loyalty card programs',
      'Coupons, bonus stamps & promos',
      'CSV analytics export',
    ],
  },
  {
    id: 'pro',
    name: 'Multi-Branch Pro',
    audience: 'For expanding provincial brands',
    priceMonthly: '₱799',
    billingNote: 'Planned monthly pricing · Preview only',
    maxBranches: 25,
    maxPrograms: 25,
    maxPromotions: 50,
    features: [
      'Up to 25 branch locations nationwide',
      'Unlimited-scale loyalty campaigns',
      'Staff access & advanced reporting',
      'Priority onboarding support',
    ],
  },
];
