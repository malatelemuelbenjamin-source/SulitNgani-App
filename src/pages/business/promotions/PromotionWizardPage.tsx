import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Rocket,
  Save,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { PromotionPermissionGuard } from '@/src/components/promotion/PromotionPermissionGuard';
import {
  ELIGIBILITY_LABELS,
  PROMOTION_TYPE_LABELS,
} from '@/src/components/promotion/PromotionBadges';
import { Button } from '@/src/components/ui/Button';
import { PageHeader } from '@/src/components/ui/Feedback';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  createPromotionDraft,
  fetchBusinessPromotionById,
  publishPromotion,
  updatePromotionDraft,
  validatePromotionForPublish,
  type PromotionInput,
} from '@/src/services/promotion/promotionService';
import { formatDiscountLabel } from '@/src/services/promotion/discountCalculator';
import { cn } from '@/src/lib/utilities/helpers';
import type {
  PromotionCampaignType,
  PromotionCustomerEligibility,
} from '@/src/types/promotion';

const STEPS = [
  'Basic Info',
  'Discount',
  'Availability',
  'Usage Limits',
  'Eligibility',
  'Preview & Publish',
] as const;

export function PromotionWizardPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const { showToast } = useToast();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEdit);

  const [form, setForm] = useState<PromotionInput>({
    title: '',
    description: '',
    promotion_type: 'percentage_discount',
    image_url: null,
    terms_and_conditions: '',
    discount_config: {
      discount_percentage: 10,
      fixed_discount_amount: null,
      minimum_purchase_amount: null,
      maximum_discount_amount: null,
      free_item_description: null,
      applicable_products: null,
    },
    usage_limits: {
      total_quantity: 100,
      per_customer_limit: 1,
      per_day_limit: null,
      claim_limit: null,
      redemption_limit: null,
    },
    stacking_config: {
      mode: 'exclusive',
      max_coupons_per_transaction: 1,
    },
    customer_eligibility: 'all_customers',
    eligible_branch_ids: [],
    eligible_campaign_ids: [],
    starts_at: new Date().toISOString().slice(0, 10),
    ends_at: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    start_time: '00:00',
    end_time: '23:59',
    paused_coupon_policy: 'honor_claimed',
  });

  useDocumentMeta({
    title: isEdit ? 'Edit Promotion | SulitNgani' : 'Create Promotion | SulitNgani',
    description: 'Create and publish promotional campaigns and digital coupons.',
    noIndex: true,
  });

  useEffect(() => {
    if (!isEdit && authorizedBranches.length > 0 && form.eligible_branch_ids.length === 0) {
      setForm((prev) => ({
        ...prev,
        eligible_branch_ids: authorizedBranches.filter((b) => b.is_active).map((b) => b.id),
      }));
    }
  }, [isEdit, authorizedBranches, form.eligible_branch_ids.length]);

  useEffect(() => {
    if (!isEdit || !id || !user || !business) return;
    (async () => {
      try {
        const res = await fetchBusinessPromotionById({
          actorId: user.id,
          businessId: business.id,
          promotionId: id,
        });
        if (!res) {
          setError('Promotion not found.');
          return;
        }
        const p = res.promotion;
        setForm({
          title: p.title,
          description: p.description,
          promotion_type: p.promotion_type,
          image_url: p.image_url,
          terms_and_conditions: p.terms_and_conditions,
          discount_config: { ...p.discount_config },
          usage_limits: { ...p.usage_limits },
          stacking_config: { ...p.stacking_config },
          customer_eligibility: p.customer_eligibility,
          eligible_branch_ids: [...p.eligible_branch_ids],
          eligible_campaign_ids: [...p.eligible_campaign_ids],
          starts_at: p.starts_at ? p.starts_at.slice(0, 10) : null,
          ends_at: p.ends_at ? p.ends_at.slice(0, 10) : null,
          start_time: p.start_time,
          end_time: p.end_time,
          paused_coupon_policy: p.paused_coupon_policy,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load promotion.');
      } finally {
        setLoading(false);
      }
    })();
  }, [isEdit, id, user, business]);

  const toIsoPayload = (): PromotionInput => ({
    ...form,
    starts_at: form.starts_at ? new Date(`${form.starts_at}T${form.start_time || '00:00'}:00+08:00`).toISOString() : null,
    ends_at: form.ends_at ? new Date(`${form.ends_at}T${form.end_time || '23:59'}:59+08:00`).toISOString() : null,
  });

  const publishErrors = validatePromotionForPublish(toIsoPayload());

  const handleSaveDraft = async () => {
    if (!user || !business) return;
    setSaving(true);
    setError(null);
    try {
      const payload = toIsoPayload();
      const saved = isEdit && id
        ? await updatePromotionDraft({
            actorId: user.id,
            businessId: business.id,
            promotionId: id,
            input: payload,
          })
        : await createPromotionDraft({
            actorId: user.id,
            businessId: business.id,
            input: payload,
          });
      showToast({
        type: 'success',
        title: isEdit ? 'Promotion updated' : 'Draft saved',
        description: `"${saved.title}" saved successfully.`,
      });
      navigate(`/business/promotions/${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!user || !business) return;
    if (publishErrors.length > 0) {
      setError(publishErrors[0]);
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      const payload = toIsoPayload();
      const saved = isEdit && id
        ? await updatePromotionDraft({
            actorId: user.id,
            businessId: business.id,
            promotionId: id,
            input: payload,
          })
        : await createPromotionDraft({
            actorId: user.id,
            businessId: business.id,
            input: payload,
          });
      const published = await publishPromotion({
        actorId: user.id,
        businessId: business.id,
        promotionId: saved.id,
      });
      showToast({
        type: 'success',
        title: `Promotion ${published.status === 'SCHEDULED' ? 'scheduled' : 'published'}!`,
        description: `"${published.title}" is now ready for customers.`,
      });
      navigate(`/business/promotions/${published.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish promotion.');
    } finally {
      setPublishing(false);
    }
  };

  const toggleBranch = (branchId: string) => {
    setForm((prev) => ({
      ...prev,
      eligible_branch_ids: prev.eligible_branch_ids.includes(branchId)
        ? prev.eligible_branch_ids.filter((b) => b !== branchId)
        : [...prev.eligible_branch_ids, branchId],
    }));
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Promotions', to: '/business/promotions' },
        { label: isEdit ? 'Edit Promotion' : 'Create Promotion' },
      ]}
    >
      <div className="space-y-6 max-w-4xl">
        <PageHeader
          title={isEdit ? 'Edit Promotion' : 'Create Promotion'}
          description="Configure discount rules, schedule, usage limits, and customer eligibility."
          action={
            <Link to="/business/promotions">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Back
              </Button>
            </Link>
          }
        />

        <PromotionPermissionGuard
          requiredPermissions={
            isEdit ? ['promotions.edit', 'promotions.publish'] : ['promotions.create', 'promotions.publish']
          }
        >
          {loading ? (
            <div className="py-12 text-center text-sm text-[#64748B]">Loading promotion...</div>
          ) : (
            <div className="space-y-6">
              {/* Step Progress */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {STEPS.map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setStep(idx)}
                    className={cn(
                      'shrink-0 px-3 py-2 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer',
                      idx === step
                        ? 'bg-[#087F5B] text-white border-[#087F5B]'
                        : idx < step
                          ? 'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7] dark:bg-[#113125] dark:text-[#6EE7B7]'
                          : 'bg-white dark:bg-[#111E19] text-[#64748B] border-[#E2E8E4] dark:border-[#233830]'
                    )}
                  >
                    {idx + 1}. {label}
                  </button>
                ))}
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] dark:bg-[#2A1414] p-3.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

              <div className="rounded-[24px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-6 space-y-5">
                {step === 0 && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Step 1: Basic Information
                    </h2>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Promotion Title *</label>
                      <input
                        type="text"
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="e.g. Weekend 10% OFF Coffee"
                        className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Promotion Type *</label>
                      <select
                        value={form.promotion_type}
                        onChange={(e) => {
                          const next = e.target.value as PromotionCampaignType;
                          setForm({
                            ...form,
                            promotion_type: next,
                            discount_config: {
                              ...form.discount_config,
                              discount_percentage: next === 'percentage_discount' ? 10 : null,
                              fixed_discount_amount: next === 'fixed_discount' || next === 'minimum_purchase' ? 50 : null,
                              free_item_description: next === 'free_item' ? form.discount_config.free_item_description : null,
                            },
                          });
                        }}
                        className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                      >
                        {Object.entries(PROMOTION_TYPE_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Description *</label>
                      <textarea
                        rows={3}
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="Explain what customers get with this promotion..."
                        className="w-full rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Promotion Image URL (optional)</label>
                      <input
                        type="url"
                        value={form.image_url || ''}
                        onChange={(e) => setForm({ ...form, image_url: e.target.value || null })}
                        placeholder="https://..."
                        className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Terms and Conditions *</label>
                      <textarea
                        rows={3}
                        value={form.terms_and_conditions}
                        onChange={(e) => setForm({ ...form, terms_and_conditions: e.target.value })}
                        placeholder="e.g. Valid for dine-in and takeout only. Cannot be combined with other promos."
                        className="w-full rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3 text-sm"
                      />
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Step 2: Discount Configuration
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Discount Percentage (%)</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={form.discount_config.discount_percentage ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              discount_config: {
                                ...form.discount_config,
                                discount_percentage: e.target.value ? Number(e.target.value) : null,
                              },
                            })
                          }
                          placeholder="e.g. 10"
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Fixed Discount (PHP)</label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={form.discount_config.fixed_discount_amount ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              discount_config: {
                                ...form.discount_config,
                                fixed_discount_amount: e.target.value ? Number(e.target.value) : null,
                              },
                            })
                          }
                          placeholder="e.g. 50"
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Minimum Purchase (PHP)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.discount_config.minimum_purchase_amount ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              discount_config: {
                                ...form.discount_config,
                                minimum_purchase_amount: e.target.value ? Number(e.target.value) : null,
                              },
                            })
                          }
                          placeholder="e.g. 1000"
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Maximum Discount Cap (PHP)</label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          value={form.discount_config.maximum_discount_amount ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              discount_config: {
                                ...form.discount_config,
                                maximum_discount_amount: e.target.value ? Number(e.target.value) : null,
                              },
                            })
                          }
                          placeholder="e.g. 200"
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Free Item Description</label>
                      <input
                        type="text"
                        value={form.discount_config.free_item_description || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            discount_config: {
                              ...form.discount_config,
                              free_item_description: e.target.value || null,
                            },
                          })
                        }
                        placeholder="e.g. Free Regular Iced Coffee"
                        className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Applicable Products or Categories</label>
                      <input
                        type="text"
                        value={form.discount_config.applicable_products || ''}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            discount_config: {
                              ...form.discount_config,
                              applicable_products: e.target.value || null,
                            },
                          })
                        }
                        placeholder="e.g. All espresso beverages"
                        className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Step 3: Availability &amp; Participating Branches
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Start Date</label>
                        <input
                          type="date"
                          value={form.starts_at || ''}
                          onChange={(e) => setForm({ ...form, starts_at: e.target.value || null })}
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">End Date</label>
                        <input
                          type="date"
                          value={form.ends_at || ''}
                          onChange={(e) => setForm({ ...form, ends_at: e.target.value || null })}
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Start Time (Asia/Manila)</label>
                        <input
                          type="time"
                          value={form.start_time || '00:00'}
                          onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">End Time (Asia/Manila)</label>
                        <input
                          type="time"
                          value={form.end_time || '23:59'}
                          onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold">Participating Branches *</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {authorizedBranches.map((b) => {
                          const checked = form.eligible_branch_ids.includes(b.id);
                          return (
                            <label
                              key={b.id}
                              className={cn(
                                'flex items-center gap-2.5 rounded-[12px] border p-3 text-xs cursor-pointer',
                                checked
                                  ? 'border-[#087F5B] bg-[#ECFDF5] dark:bg-[#112A20]'
                                  : 'border-[#E2E8E4] dark:border-[#233830]'
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleBranch(b.id)}
                                className="accent-[#087F5B]"
                              />
                              <span className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                                {b.branch_name} ({b.municipality})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Step 4: Usage Limits &amp; Stacking Rules
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Total Coupon Quantity (blank = unlimited)</label>
                        <input
                          type="number"
                          min="1"
                          value={form.usage_limits.total_quantity ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              usage_limits: {
                                ...form.usage_limits,
                                total_quantity: e.target.value ? Number(e.target.value) : null,
                              },
                            })
                          }
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Per-Customer Limit *</label>
                        <input
                          type="number"
                          min="1"
                          value={form.usage_limits.per_customer_limit}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              usage_limits: {
                                ...form.usage_limits,
                                per_customer_limit: Math.max(1, Number(e.target.value) || 1),
                              },
                            })
                          }
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Per-Day Redemption Limit (optional)</label>
                        <input
                          type="number"
                          min="1"
                          value={form.usage_limits.per_day_limit ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              usage_limits: {
                                ...form.usage_limits,
                                per_day_limit: e.target.value ? Number(e.target.value) : null,
                              },
                            })
                          }
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Coupon Stacking Policy</label>
                        <select
                          value={form.stacking_config.mode}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              stacking_config: {
                                mode: e.target.value as 'exclusive' | 'compatible',
                                max_coupons_per_transaction: e.target.value === 'exclusive' ? 1 : 2,
                              },
                            })
                          }
                          className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                        >
                          <option value="exclusive">Exclusive (1 coupon per transaction)</option>
                          <option value="compatible">Allow compatible coupons</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Paused Promotion Policy</label>
                      <select
                        value={form.paused_coupon_policy}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            paused_coupon_policy: e.target.value as 'honor_claimed' | 'hold_until_resumed',
                          })
                        }
                        className="w-full h-11 rounded-[12px] border border-[#CBD5E1] dark:border-[#2C423A] bg-[#F7F9F7] dark:bg-[#0F1C18] px-3 text-sm"
                      >
                        <option value="honor_claimed">Honor already-claimed coupons when paused</option>
                        <option value="hold_until_resumed">Temporarily hold redemptions until resumed</option>
                      </select>
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Step 5: Customer Eligibility Rules
                    </h2>
                    <div className="space-y-2">
                      {(Object.entries(ELIGIBILITY_LABELS) as Array<[PromotionCustomerEligibility, string]>).map(
                        ([key, label]) => (
                          <label
                            key={key}
                            className={cn(
                              'flex items-center gap-3 rounded-[14px] border p-4 cursor-pointer',
                              form.customer_eligibility === key
                                ? 'border-[#087F5B] bg-[#ECFDF5] dark:bg-[#112A20]'
                                : 'border-[#E2E8E4] dark:border-[#233830]'
                            )}
                          >
                            <input
                              type="radio"
                              name="eligibility"
                              checked={form.customer_eligibility === key}
                              onChange={() => setForm({ ...form, customer_eligibility: key })}
                              className="accent-[#087F5B]"
                            />
                            <span className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                              {label}
                            </span>
                          </label>
                        )
                      )}
                    </div>
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-5">
                    <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
                      Step 6: Preview &amp; Publish
                    </h2>

                    {/* Customer-facing preview card */}
                    <div className="rounded-[22px] overflow-hidden border border-[#F5B942]/70 max-w-md bg-white dark:bg-[#0F1C18]">
                      <div className="bg-gradient-to-br from-[#064E3B] to-[#087F5B] text-white p-5 space-y-1">
                        <p className="text-xs text-[#D1FAE5] font-semibold">
                          {business?.business_name || 'Your Business'}
                        </p>
                        <p className="text-2xl font-extrabold">
                          {formatDiscountLabel(form.promotion_type, form.discount_config)}
                        </p>
                        <p className="text-sm font-semibold">{form.title || 'Untitled Promotion'}</p>
                      </div>
                      <div className="p-5 space-y-2 text-xs text-[#475569] dark:text-[#A9BCB3]">
                        <p>{form.description || 'No description added yet.'}</p>
                        <p>
                          <strong>Eligibility:</strong> {ELIGIBILITY_LABELS[form.customer_eligibility]}
                        </p>
                        <p>
                          <strong>Terms:</strong> {form.terms_and_conditions || 'Add terms before publishing.'}
                        </p>
                      </div>
                    </div>

                    {publishErrors.length > 0 ? (
                      <div className="rounded-[14px] border border-[#FCD34D] bg-[#FFFBEB] dark:bg-[#2B1F0A] p-4 space-y-1 text-xs text-[#92400E] dark:text-[#FCD34D]">
                        <p className="font-bold">Complete these items before publishing:</p>
                        <ul className="list-disc list-inside space-y-0.5">
                          {publishErrors.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <div className="rounded-[14px] border border-[#6EE7B7] bg-[#ECFDF5] dark:bg-[#112A20] p-4 text-xs text-[#064E3B] dark:text-[#6EE7B7] flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>All checks passed! Ready to publish to SulitNgani customers.</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Navigation controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={step === 0}
                    onClick={() => setStep((s) => Math.max(0, s - 1))}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Previous
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      loading={saving}
                      onClick={() => void handleSaveDraft()}
                      leftIcon={<Save className="w-4 h-4" />}
                    >
                      Save Draft
                    </Button>
                    {step < STEPS.length - 1 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                      >
                        Next
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        loading={publishing}
                        disabled={publishErrors.length > 0}
                        onClick={() => void handlePublish()}
                        leftIcon={<Rocket className="w-4 h-4" />}
                      >
                        Publish Promotion
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </PromotionPermissionGuard>
      </div>
    </BusinessDashboardLayout>
  );
}
