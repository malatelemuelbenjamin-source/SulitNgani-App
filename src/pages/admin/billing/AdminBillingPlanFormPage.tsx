import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/FormControls';
import { AdminBillingGuard } from '@/src/components/billing/BillingPermissionGuard';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  FEATURE_LABELS,
  createDraftPlan,
  getSubscriptionPlanById,
  publishPlan,
  updatePlan,
} from '@/src/services/billing';
import type {
  EntitlementFeatureKey,
  SubscriptionPlanFeatures,
  SubscriptionPlanLimits,
} from '@/src/types/billing';

const DEFAULT_FEATURES: SubscriptionPlanFeatures = {
  loyalty_cards: true,
  digital_stamps: true,
  reward_redemption: true,
  coupons: false,
  promotions: false,
  referrals: false,
  analytics_access: true,
  advanced_reports: false,
  report_export: false,
  custom_branding: false,
};

const DEFAULT_LIMITS: SubscriptionPlanLimits = {
  max_branches: 1,
  max_staff: 3,
  max_loyalty_campaigns: 2,
  max_promotions: 2,
  max_referral_campaigns: 0,
};

export function AdminBillingPlanFormPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const existing = id ? getSubscriptionPlanById(id) : null;
  const isEdit = Boolean(id);

  const [code, setCode] = useState(existing?.code || '');
  const [name, setName] = useState(existing?.name || '');
  const [tagline, setTagline] = useState(existing?.tagline || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [isTrialPlan, setIsTrialPlan] = useState(existing?.is_trial_plan ?? false);
  const [isCustomPricing, setIsCustomPricing] = useState(existing?.is_custom_pricing ?? false);
  const [isFeatured, setIsFeatured] = useState(existing?.is_featured ?? false);
  const [priceMonthly, setPriceMonthly] = useState(existing?.price_monthly_php ?? 299);
  const [priceAnnual, setPriceAnnual] = useState(existing?.price_annual_php ?? 2990);
  const [trialDays, setTrialDays] = useState(existing?.trial_duration_days ?? 14);
  const [graceDays, setGraceDays] = useState(existing?.grace_period_days ?? 7);
  const [limits, setLimits] = useState<SubscriptionPlanLimits>(
    existing ? { ...existing.limits } : { ...DEFAULT_LIMITS }
  );
  const [features, setFeatures] = useState<SubscriptionPlanFeatures>(
    existing ? { ...existing.features } : { ...DEFAULT_FEATURES }
  );
  const [publishNow, setPublishNow] = useState(false);

  useDocumentMeta({
    title: isEdit ? 'Edit Plan | SulitNgani Billing' : 'Create Plan | SulitNgani Billing',
    description: 'Configure subscription pricing, limits, and feature entitlements.',
    noIndex: true,
  });

  if (!user) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        code,
        name,
        tagline,
        description,
        is_trial_plan: isTrialPlan,
        is_custom_pricing: isCustomPricing,
        is_featured: isFeatured,
        price_monthly_php: Number(priceMonthly) || 0,
        price_annual_php: Number(priceAnnual) || 0,
        trial_duration_days: Number(trialDays) || 0,
        grace_period_days: Number(graceDays) || 0,
        limits: {
          max_branches: Math.max(1, Number(limits.max_branches) || 1),
          max_staff: Math.max(1, Number(limits.max_staff) || 1),
          max_loyalty_campaigns: Math.max(1, Number(limits.max_loyalty_campaigns) || 1),
          max_promotions: Math.max(0, Number(limits.max_promotions) || 0),
          max_referral_campaigns: Math.max(0, Number(limits.max_referral_campaigns) || 0),
        },
        features,
      };

      const saved = id ? updatePlan(user.id, id, payload) : createDraftPlan(user.id, payload);
      if (publishNow) {
        publishPlan(user.id, saved.id);
      }
      showToast({
        type: 'success',
        title: id ? 'Plan updated' : publishNow ? 'Plan created & published' : 'Draft plan created',
        description: id
          ? 'Existing subscriber price snapshots remain preserved.'
          : `${saved.name} saved cleanly.`,
      });
      navigate(`/admin/billing/plans/${saved.id}`);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Check plan details.',
      });
    }
  };

  return (
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Billing', to: '/admin/billing' },
        { label: 'Plans', to: '/admin/billing/plans' },
        { label: isEdit ? 'Edit' : 'Create' },
      ]}
    >
      <AdminBillingGuard permission="billing.plans.manage">
        <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
          <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              {isEdit ? `Edit Plan: ${existing?.name || id}` : 'Create Subscription Plan'}
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Changes apply to future published versions only and never alter existing customers&apos; agreed price.
            </p>
          </div>

          <Card className="p-6 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Identity &amp; Pricing</CardTitle>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Plan Code"
                required
                placeholder="e.g., GROWTH"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <Input
                label="Plan Name"
                required
                placeholder="e.g., Growth"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <Input
              label="Tagline"
              placeholder="Short value proposition"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
            <Textarea
              label="Description"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="flex flex-wrap gap-5 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTrialPlan}
                  onChange={(e) => setIsTrialPlan(e.target.checked)}
                  className="w-4 h-4 accent-[#087F5B]"
                />
                <span>Free Trial Plan</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCustomPricing}
                  onChange={(e) => setIsCustomPricing(e.target.checked)}
                  className="w-4 h-4 accent-[#087F5B]"
                />
                <span>Custom / Enterprise Pricing</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 accent-[#087F5B]"
                />
                <span>Highlight as Popular</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <Input
                label="Monthly Price (PHP)"
                type="number"
                min={0}
                disabled={isCustomPricing || isTrialPlan}
                value={priceMonthly}
                onChange={(e) => setPriceMonthly(Number(e.target.value))}
              />
              <Input
                label="Annual Price (PHP)"
                type="number"
                min={0}
                disabled={isCustomPricing || isTrialPlan}
                value={priceAnnual}
                onChange={(e) => setPriceAnnual(Number(e.target.value))}
              />
              <Input
                label="Trial Days"
                type="number"
                min={0}
                max={365}
                value={trialDays}
                onChange={(e) => setTrialDays(Number(e.target.value))}
              />
              <Input
                label="Grace Days"
                type="number"
                min={0}
                max={90}
                value={graceDays}
                onChange={(e) => setGraceDays(Number(e.target.value))}
              />
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Resource Limits</CardTitle>
              <CardDescription>Enforced by the centralized entitlement engine</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <Input
                label="Branches"
                type="number"
                min={1}
                value={limits.max_branches}
                onChange={(e) => setLimits({ ...limits, max_branches: Number(e.target.value) })}
              />
              <Input
                label="Staff Seats"
                type="number"
                min={1}
                value={limits.max_staff}
                onChange={(e) => setLimits({ ...limits, max_staff: Number(e.target.value) })}
              />
              <Input
                label="Loyalty Cards"
                type="number"
                min={1}
                value={limits.max_loyalty_campaigns}
                onChange={(e) =>
                  setLimits({ ...limits, max_loyalty_campaigns: Number(e.target.value) })
                }
              />
              <Input
                label="Promotions"
                type="number"
                min={0}
                value={limits.max_promotions}
                onChange={(e) => setLimits({ ...limits, max_promotions: Number(e.target.value) })}
              />
              <Input
                label="Referrals"
                type="number"
                min={0}
                value={limits.max_referral_campaigns}
                onChange={(e) =>
                  setLimits({ ...limits, max_referral_campaigns: Number(e.target.value) })
                }
              />
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Feature Entitlements</CardTitle>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(Object.keys(FEATURE_LABELS) as EntitlementFeatureKey[]).map((key) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 p-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={features[key]}
                    onChange={(e) => setFeatures({ ...features, [key]: e.target.checked })}
                    className="w-4 h-4 accent-[#087F5B]"
                  />
                  <span className="font-medium text-[#14251F] dark:text-[#EDF4F0]">
                    {FEATURE_LABELS[key]}
                  </span>
                </label>
              ))}
            </div>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="w-4 h-4 accent-[#087F5B]"
              />
              <span>Publish new immutable version snapshot on save</span>
            </label>
            <div className="flex gap-2">
              <Link to="/admin/billing/plans">
                <Button variant="outline" size="sm">Cancel</Button>
              </Link>
              <Button type="submit" variant="primary" size="sm">
                {isEdit ? 'Save Changes' : 'Save Plan'}
              </Button>
            </div>
          </div>
        </form>
      </AdminBillingGuard>
    </AdminShell>
  );
}
