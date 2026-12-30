import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ImagePlus,
  Rocket,
  Save,
  Trash2,
} from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { ErrorState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { CardColorPicker, ContrastWarning } from '@/src/components/loyalty/CardColorPicker';
import { CardThemeSelector } from '@/src/components/loyalty/CardThemeSelector';
import { LoyaltyCardPreview, resolveRewardPreviewSummary } from '@/src/components/loyalty/LoyaltyCardPreview';
import { StampIconSelector } from '@/src/components/loyalty/StampIconSelector';
import { RewardConfigurationForm } from '@/src/components/loyalty/RewardConfigurationForm';
import { BranchAssignmentSelector } from '@/src/components/loyalty/BranchAssignmentSelector';
import { CampaignPublishDialog } from '@/src/components/loyalty/CampaignDialogs';
import { CampaignStatusBadge } from '@/src/components/loyalty/CampaignStatusBadge';
import {
  CARD_THEME_PRESETS,
  createDefaultCardDesign,
  createDefaultRewardConfig,
  createDefaultStampConfig,
  type CardThemePreset,
} from '@/src/config/loyaltyThemes';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { useLoyaltyCampaigns } from '@/src/hooks/useLoyaltyCampaigns';
import { uploadCampaignLogoAsset } from '@/src/services/loyalty/loyaltyCampaignRepository';
import {
  duplicateLoyaltyCampaign,
  getLoyaltyCampaignByIdSync,
  publishLoyaltyCampaign,
  saveLoyaltyCampaignDraft,
} from '@/src/services/loyalty/loyaltyCampaignService';
import { getLoyaltySubscriptionSummary } from '@/src/services/loyalty/loyaltySubscriptionService';
import {
  formatManilaDateRange,
  formatPhp,
  validateFullCampaignForPublish,
  validateStep1Info,
  validateStep2Branding,
  validateStep3Stamps,
  validateStep4Reward,
  validateStep5Branches,
} from '@/src/services/loyalty/loyaltyValidationService';
import { cn } from '@/src/lib/utilities/helpers';
import type {
  CardBackgroundStyle,
  CardCornerRadius,
  CardLogoPlacement,
  LoyaltyCampaignInput,
  LoyaltyCampaignStatus,
  StampAreaAppearance,
} from '@/src/types/loyalty';

const STEPS = [
  { id: 1, title: 'Campaign Info' },
  { id: 2, title: 'Card Branding' },
  { id: 3, title: 'Stamp Design' },
  { id: 4, title: 'Reward Config' },
  { id: 5, title: 'Branches' },
  { id: 6, title: 'Review & Publish' },
] as const;

function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function LoyaltyCardWizardPage() {
  const { id: routeCampaignId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const { campaigns, dataMode, loading: listLoading } = useLoyaltyCampaigns(business?.id);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEditMode = Boolean(routeCampaignId);
  const [step, setStep] = useState(1);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [existingStatus, setExistingStatus] = useState<LoyaltyCampaignStatus>('draft');
  const [initialized, setInitialized] = useState(false);

  const [form, setForm] = useState<LoyaltyCampaignInput>(() => ({
    name: '',
    description: '',
    internal_ref: '',
    program_type: 'digital_stamp_card',
    design_config: createDefaultCardDesign(business?.logo_url),
    stamp_config: createDefaultStampConfig(),
    reward_config: createDefaultRewardConfig(10),
    branch_assignment_mode: 'selected',
    branch_ids: [],
    no_expiration: true,
    starts_at: new Date().toISOString().slice(0, 10),
    ends_at: null,
  }));

  useDocumentMeta({
    title: `${isEditMode ? 'Edit Loyalty Card' : 'Create Loyalty Card'} | SulitNgani`,
    description: 'Design your digital stamp card, configure rewards, assign branches, and publish.',
    noIndex: true,
  });

  // Load existing campaign in edit mode
  useEffect(() => {
    if (!business || initialized) return;
    if (isEditMode && routeCampaignId) {
      if (dataMode === 'supabase' && listLoading) return;
      const found =
        dataMode === 'local'
          ? getLoyaltyCampaignByIdSync(business.id, routeCampaignId).campaign
          : campaigns.find((c) => c.id === routeCampaignId) || null;
      if (found) {
        setExistingStatus(found.effective_status);
        setForm({
          id: found.id,
          name: found.name,
          description: found.description,
          internal_ref: found.internal_ref,
          program_type: found.program_type,
          design_config: { ...found.design_config },
          stamp_config: { ...found.stamp_config },
          reward_config: { ...found.reward_config },
          branch_assignment_mode: found.branch_assignment_mode,
          branch_ids: [...found.branch_ids],
          no_expiration: found.no_expiration,
          starts_at: toDateInputValue(found.starts_at),
          ends_at: toDateInputValue(found.ends_at),
        });
      }
      setInitialized(true);
    } else {
      const activeIds = authorizedBranches
        .filter((b) => b.meta.status === 'active' && b.is_active)
        .map((b) => b.id);
      if (activeIds.length === 1) {
        setForm((prev) => ({
          ...prev,
          branch_assignment_mode: 'single',
          branch_ids: [activeIds[0]],
        }));
      }
      setInitialized(true);
    }
  }, [business, initialized, isEditMode, routeCampaignId, dataMode, listLoading, campaigns, authorizedBranches]);

  // Warn on browser reload with unsaved edits
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const subSummary = useMemo(
    () => (business ? getLoyaltySubscriptionSummary(business.id, campaigns) : null),
    [business, campaigns]
  );

  const activeBranchIds = useMemo(
    () =>
      authorizedBranches
        .filter((b) => b.meta.status === 'active' && b.is_active)
        .map((b) => b.id),
    [authorizedBranches]
  );

  const existingRefs = useMemo(
    () =>
      campaigns
        .filter((c) => c.id !== form.id)
        .map((c) => c.internal_ref)
        .filter((r): r is string => Boolean(r)),
    [campaigns, form.id]
  );

  const isPublishedLocked = existingStatus === 'published';
  const isReadOnly = existingStatus === 'archived' || existingStatus === 'expired';

  const updateForm = (patch: Partial<LoyaltyCampaignInput>) => {
    setDirty(true);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const applyPresetTheme = (preset: CardThemePreset) => {
    setDirty(true);
    setForm((prev) => ({
      ...prev,
      design_config: {
        ...prev.design_config,
        theme_id: preset.id,
        ...preset.design,
      },
      stamp_config: {
        ...prev.stamp_config,
        ...preset.stampColors,
      },
    }));
  };

  const handleResetTheme = () => {
    applyPresetTheme(CARD_THEME_PRESETS[0]);
  };

  const handleLogoUpload = async (file?: File) => {
    if (!file || !business) return;
    try {
      const url = await uploadCampaignLogoAsset(business.id, file);
      setDirty(true);
      setForm((prev) => ({
        ...prev,
        design_config: {
          ...prev.design_config,
          campaign_logo_url: url,
          use_business_logo: false,
        },
      }));
      showToast({ type: 'success', title: 'Logo updated', description: 'Preview updated with your uploaded logo.' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Logo upload rejected',
        description: err instanceof Error ? err.message : 'Please select a valid PNG, JPG, or WebP image.',
      });
    }
  };

  const validateCurrentStep = (s: number): boolean => {
    let result = { valid: true, errors: {} as Record<string, string> };
    if (s === 1) result = validateStep1Info(form, existingRefs);
    if (s === 2) result = validateStep2Branding(form.design_config);
    if (s === 3) result = validateStep3Stamps(form.stamp_config);
    if (s === 4) result = validateStep4Reward(form.reward_config, form.stamp_config.stamp_count);
    if (s === 5) result = validateStep5Branches(form.branch_ids, activeBranchIds);
    setErrors(result.errors);
    return result.valid;
  };

  const handleNext = () => {
    if (!validateCurrentStep(step)) {
      showToast({ type: 'error', title: 'Please fix highlighted fields', description: 'Complete this step before continuing.' });
      return;
    }
    setStep((s) => Math.min(6, s + 1));
  };

  const buildPayload = (): LoyaltyCampaignInput => ({
    ...form,
    starts_at: form.starts_at ? new Date(`${form.starts_at}T00:00:00+08:00`).toISOString() : null,
    ends_at:
      form.no_expiration || !form.ends_at
        ? null
        : new Date(`${form.ends_at}T23:59:59+08:00`).toISOString(),
    reward_config: {
      ...form.reward_config,
      required_stamps: form.stamp_config.stamp_count,
    },
  });

  const handleSaveDraft = async (): Promise<string | null> => {
    if (!user || !business) return null;
    if (!validateStep1Info(form, existingRefs).valid) {
      setErrors(validateStep1Info(form, existingRefs).errors);
      setStep(1);
      showToast({ type: 'error', title: 'Campaign name or dates invalid', description: 'Fix Step 1 before saving.' });
      return null;
    }
    setSaving(true);
    try {
      const saved = await saveLoyaltyCampaignDraft({
        actorId: user.id,
        businessId: business.id,
        input: buildPayload(),
      });
      setForm((prev) => ({ ...prev, id: saved.id }));
      setDirty(false);
      showToast({
        type: 'success',
        title: isPublishedLocked ? 'Allowed updates saved' : 'Draft saved',
        description: `"${saved.name}" has been saved safely.`,
      });
      if (!isEditMode) {
        navigate(`/business/loyalty-cards/${saved.id}/edit`, { replace: true });
      }
      return saved.id;
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save campaign.',
      });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (!user || !business) return;
    const validation = validateFullCampaignForPublish(buildPayload(), existingRefs, activeBranchIds);
    if (!validation.valid) {
      setErrors(validation.errors);
      setPublishOpen(false);
      showToast({
        type: 'error',
        title: 'Campaign incomplete',
        description: Object.values(validation.errors)[0],
      });
      return;
    }

    setPublishing(true);
    try {
      const savedId = await handleSaveDraft();
      if (!savedId) return;
      await publishLoyaltyCampaign({
        actorId: user.id,
        businessId: business.id,
        campaignId: savedId,
      });
      setPublishOpen(false);
      setDirty(false);
      showToast({
        type: 'success',
        title: 'Loyalty campaign published',
        description: `"${form.name}" is now live as a versioned campaign.`,
      });
      navigate(`/business/loyalty-cards/${savedId}`, { replace: true });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Publishing blocked',
        description: err instanceof Error ? err.message : 'Could not publish campaign.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleDuplicateFromEdit = async () => {
    if (!user || !business || !form.id) return;
    try {
      const copy = await duplicateLoyaltyCampaign({
        actorId: user.id,
        businessId: business.id,
        campaignId: form.id,
      });
      showToast({ type: 'success', title: 'Duplicated as draft', description: `Editing "${copy.name}".` });
      setInitialized(false);
      navigate(`/business/loyalty-cards/${copy.id}/edit`, { replace: true });
    } catch (err) {
      showToast({ type: 'error', title: 'Duplicate failed', description: err instanceof Error ? err.message : 'Could not duplicate campaign.' });
    }
  };

  if (!business) return null;
  if (!initialized || (isEditMode && dataMode === 'supabase' && listLoading)) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
          { label: 'Loading...' },
        ]}
      >
        <LoadingSpinner label="Loading campaign designer..." />
      </BusinessDashboardLayout>
    );
  }

  const publishReadinessIssues: string[] = [];
  if (business.status !== 'active') {
    publishReadinessIssues.push('Business must be verified and active before publishing.');
  }
  if (subSummary && !subSummary.isEligibleToPublish) {
    publishReadinessIssues.push(`Subscription status (${subSummary.subscriptionStatus}) is not eligible to publish.`);
  }
  if (subSummary && !isPublishedLocked && subSummary.activeCampaignsCount >= subSummary.maxCampaigns) {
    publishReadinessIssues.push(
      `Plan campaign limit reached (${subSummary.activeCampaignsCount}/${subSummary.maxCampaigns} active campaigns).`
    );
  }
  const fullCheck = validateFullCampaignForPublish(buildPayload(), existingRefs, activeBranchIds);
  if (!fullCheck.valid) {
    publishReadinessIssues.push(...Object.values(fullCheck.errors));
  }

  const showStickyPreview = step === 2 || step === 3 || step === 4;

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
        { label: isEditMode ? 'Edit Campaign' : 'Create Loyalty Card' },
      ]}
    >
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                {isEditMode ? form.name || 'Edit Loyalty Card' : 'Create Loyalty Card'}
              </h1>
              <CampaignStatusBadge status={existingStatus} />
            </div>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Step {step} of {STEPS.length}: {STEPS[step - 1].title}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (dirty ? setCancelOpen(true) : navigate('/business/loyalty-cards'))}
            >
              Cancel
            </Button>
            {!isReadOnly && (
              <Button
                variant="outline"
                size="sm"
                loading={saving}
                leftIcon={<Save className="w-4 h-4" />}
                onClick={() => void handleSaveDraft()}
              >
                {isPublishedLocked ? 'Save Changes' : 'Save as Draft'}
              </Button>
            )}
          </div>
        </div>

        {/* Lifecycle Warnings */}
        {isReadOnly && (
          <Card className="p-4 border-[#F59E0B]/50 bg-[#FFFBEB] dark:bg-[#261D0D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#92400E] dark:text-[#FDE68A]">
              This campaign is <strong>{existingStatus}</strong> and read-only to preserve history. Duplicate it to create an editable draft.
            </p>
            <Button variant="outline" size="sm" leftIcon={<Copy className="w-3.5 h-3.5" />} onClick={() => void handleDuplicateFromEdit()}>
              Duplicate as Draft
            </Button>
          </Card>
        )}

        {isPublishedLocked && (
          <Card className="p-4 border-[#087F5B]/35 bg-[#D1FAE5]/25 dark:bg-[#132920] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#064E3B] dark:text-[#A7F3D0]">
              This campaign is already <strong>Published</strong>. Stamp counts, reward type/value, and eligibility rules are locked to protect historical integrity. You may adjust branding or dates, or duplicate this campaign to launch new reward rules.
            </p>
            <Button variant="outline" size="sm" leftIcon={<Copy className="w-3.5 h-3.5" />} onClick={() => void handleDuplicateFromEdit()}>
              Duplicate as New Draft
            </Button>
          </Card>
        )}

        {/* Progress Stepper */}
        <nav aria-label="Campaign builder steps" className="overflow-x-auto pb-1">
          <ol className="flex items-center gap-2 min-w-max">
            {STEPS.map((s) => {
              const isCurrent = s.id === step;
              const isPast = s.id < step;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={cn(
                      'inline-flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                      isCurrent
                        ? 'bg-[#087F5B] text-white border-[#087F5B]'
                        : isPast
                          ? 'bg-[#D1FAE5]/40 text-[#064E3B] border-[#087F5B]/30 dark:bg-[#132920] dark:text-[#A7F3D0]'
                          : 'bg-white dark:bg-[#14231E] text-[#64748B] dark:text-[#94ABA0] border-[#E2E8E4] dark:border-[#233830]'
                    )}
                  >
                    <span className="w-5 h-5 rounded-full inline-flex items-center justify-center bg-black/10 tabular-nums">
                      {isPast ? <Check className="w-3 h-3" /> : s.id}
                    </span>
                    <span>{s.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Mobile Collapsible Preview */}
        {showStickyPreview && (
          <div className="lg:hidden">
            <Card className="p-4 space-y-3">
              <button
                type="button"
                onClick={() => setMobilePreviewOpen((v) => !v)}
                className="w-full flex items-center justify-between text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]"
              >
                <span>Live Card Preview</span>
                {mobilePreviewOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {mobilePreviewOpen && (
                <LoyaltyCardPreview
                  businessName={business.business_name}
                  businessLogoUrl={business.logo_url}
                  campaignName={form.name}
                  design={form.design_config}
                  stamp={form.stamp_config}
                  reward={form.reward_config}
                  startsAt={form.starts_at}
                  endsAt={form.ends_at}
                  noExpiration={form.no_expiration}
                />
              )}
            </Card>
          </div>
        )}

        {/* Main Workspace Split */}
        <div
          className={cn(
            'grid grid-cols-1 gap-6 items-start',
            showStickyPreview && 'lg:grid-cols-12'
          )}
        >
          {/* Left Controls */}
          <Card className={cn('p-5 sm:p-6 space-y-6', showStickyPreview && 'lg:col-span-7')}>
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <CardTitle>Campaign Information</CardTitle>
                  <CardDescription>Basic identity, program type, and schedule (displayed in Asia/Manila time).</CardDescription>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Campaign Name <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={form.name}
                      maxLength={80}
                      onChange={(e) => updateForm({ name: e.target.value })}
                      placeholder="e.g. Morning Coffee Loyalty Card"
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
                    />
                    {errors.name && <p className="text-xs text-[#DC2626]">{errors.name}</p>}
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Campaign Description
                    </label>
                    <textarea
                      rows={3}
                      disabled={isReadOnly}
                      value={form.description}
                      maxLength={400}
                      onChange={(e) => updateForm({ description: e.target.value })}
                      placeholder="Explain how customers earn stamps and enjoy rewards."
                      className="w-full p-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
                    />
                    {errors.description && <p className="text-xs text-[#DC2626]">{errors.description}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Loyalty Program Type
                    </label>
                    <select
                      value="digital_stamp_card"
                      disabled
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F1F5F3] dark:bg-[#162721] text-sm text-[#475569] dark:text-[#CBD5E1]"
                    >
                      <option value="digital_stamp_card">Digital Stamp Card (Available)</option>
                      <option value="points">Points Wallet (Future Phase)</option>
                      <option value="tiered">VIP Tiered Club (Future Phase)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Internal Reference Code (Optional)
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={form.internal_ref || ''}
                      maxLength={40}
                      onChange={(e) => updateForm({ internal_ref: e.target.value.toUpperCase() })}
                      placeholder="e.g. CAFE-2027-01"
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm font-mono uppercase text-[#14251F] dark:text-[#EDF4F0]"
                    />
                    {errors.internal_ref && <p className="text-xs text-[#DC2626]">{errors.internal_ref}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Start Date (Asia/Manila)
                    </label>
                    <input
                      type="date"
                      disabled={isReadOnly}
                      value={form.starts_at || ''}
                      onChange={(e) => updateForm({ starts_at: e.target.value || null })}
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0]"
                    />
                    {errors.starts_at && <p className="text-xs text-[#DC2626]">{errors.starts_at}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      End Date (Asia/Manila)
                    </label>
                    <input
                      type="date"
                      disabled={isReadOnly || form.no_expiration}
                      value={form.no_expiration ? '' : form.ends_at || ''}
                      onChange={(e) => updateForm({ ends_at: e.target.value || null })}
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] disabled:opacity-50"
                    />
                    {errors.ends_at && <p className="text-xs text-[#DC2626]">{errors.ends_at}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="inline-flex items-center gap-2.5 text-sm text-[#14251F] dark:text-[#EDF4F0] cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={form.no_expiration}
                        onChange={(e) =>
                          updateForm({
                            no_expiration: e.target.checked,
                            ends_at: e.target.checked ? null : form.ends_at,
                          })
                        }
                        className="w-4 h-4 accent-[#087F5B]"
                      />
                      <span>No expiration date (run until paused or archived)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <CardTitle>Card Branding</CardTitle>
                  <CardDescription>Customize presets, HEX colors, typography labels, logo placement, and surface texture.</CardDescription>
                </div>

                <CardThemeSelector
                  selectedThemeId={form.design_config.theme_id}
                  allowsPremiumThemes={Boolean(subSummary?.allowsPremiumThemes ?? true)}
                  onSelectTheme={applyPresetTheme}
                  onResetDefault={handleResetTheme}
                />

                {/* Logo Controls */}
                <div className="space-y-3 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">Logo Settings</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        void handleLogoUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isReadOnly}
                      leftIcon={<ImagePlus className="w-4 h-4" />}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload Campaign Logo
                    </Button>
                    {form.design_config.campaign_logo_url && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-[#DC2626]"
                        leftIcon={<Trash2 className="w-4 h-4" />}
                        onClick={() =>
                          updateForm({
                            design_config: {
                              ...form.design_config,
                              campaign_logo_url: null,
                              use_business_logo: Boolean(business.logo_url),
                            },
                          })
                        }
                      >
                        Remove Custom Logo
                      </Button>
                    )}
                    <label className="inline-flex items-center gap-2 text-xs text-[#475569] dark:text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={form.design_config.use_business_logo}
                        onChange={(e) =>
                          updateForm({
                            design_config: {
                              ...form.design_config,
                              use_business_logo: e.target.checked,
                            },
                          })
                        }
                        className="accent-[#087F5B]"
                      />
                      <span>Use business profile logo by default</span>
                    </label>
                  </div>
                </div>

                {/* Text Labels */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Card Title
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={form.design_config.card_title}
                      onChange={(e) =>
                        updateForm({
                          design_config: { ...form.design_config, card_title: e.target.value },
                        })
                      }
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm"
                    />
                    {errors.card_title && <p className="text-xs text-[#DC2626]">{errors.card_title}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Reward Label Prefix
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={form.design_config.reward_label}
                      onChange={(e) =>
                        updateForm({
                          design_config: { ...form.design_config, reward_label: e.target.value },
                        })
                      }
                      placeholder="Reward"
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                      Card Subtitle
                    </label>
                    <input
                      type="text"
                      disabled={isReadOnly}
                      value={form.design_config.card_subtitle}
                      onChange={(e) =>
                        updateForm({
                          design_config: { ...form.design_config, card_subtitle: e.target.value },
                        })
                      }
                      className="w-full h-10 px-3 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-sm"
                    />
                  </div>
                </div>

                {/* HEX Colors */}
                <div className="space-y-3 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <ContrastWarning
                    foreground={form.design_config.text_color}
                    background={form.design_config.background_color}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <CardColorPicker
                      label="Background Color"
                      value={form.design_config.background_color}
                      error={errors.background_color}
                      onChange={(hex) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            theme_id: 'custom',
                            background_color: hex,
                          },
                        })
                      }
                    />
                    <CardColorPicker
                      label="Secondary Color"
                      value={form.design_config.secondary_color}
                      error={errors.secondary_color}
                      onChange={(hex) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            theme_id: 'custom',
                            secondary_color: hex,
                          },
                        })
                      }
                    />
                    <CardColorPicker
                      label="Text Color"
                      value={form.design_config.text_color}
                      error={errors.text_color}
                      onChange={(hex) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            theme_id: 'custom',
                            text_color: hex,
                          },
                        })
                      }
                    />
                    <CardColorPicker
                      label="Accent Color"
                      value={form.design_config.accent_color}
                      error={errors.accent_color}
                      onChange={(hex) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            theme_id: 'custom',
                            accent_color: hex,
                          },
                        })
                      }
                    />
                    <CardColorPicker
                      label="Border Color"
                      value={form.design_config.border_color}
                      error={errors.border_color}
                      onChange={(hex) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            theme_id: 'custom',
                            border_color: hex,
                          },
                        })
                      }
                    />
                  </div>
                </div>

                {/* Layout & Surface Style */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">Background</label>
                    <select
                      disabled={isReadOnly}
                      value={form.design_config.background_style}
                      onChange={(e) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            background_style: e.target.value as CardBackgroundStyle,
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-xs"
                    >
                      <option value="solid">Solid color</option>
                      <option value="gradient">Gradient</option>
                      <option value="pattern">Subtle pattern</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">Corner Radius</label>
                    <select
                      disabled={isReadOnly}
                      value={form.design_config.corner_radius}
                      onChange={(e) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            corner_radius: e.target.value as CardCornerRadius,
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-xs"
                    >
                      <option value="sm">Small</option>
                      <option value="md">Medium</option>
                      <option value="lg">Large</option>
                      <option value="xl">Extra Large</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">Logo Position</label>
                    <select
                      disabled={isReadOnly}
                      value={form.design_config.logo_placement}
                      onChange={(e) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            logo_placement: e.target.value as CardLogoPlacement,
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-xs"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold">Stamp Area</label>
                    <select
                      disabled={isReadOnly}
                      value={form.design_config.stamp_area_appearance}
                      onChange={(e) =>
                        updateForm({
                          design_config: {
                            ...form.design_config,
                            stamp_area_appearance: e.target.value as StampAreaAppearance,
                          },
                        })
                      }
                      className="w-full h-9 px-2.5 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#0F1C18] text-xs"
                    >
                      <option value="tinted">Tinted</option>
                      <option value="surface">Light Surface</option>
                      <option value="bordered">Bordered</option>
                      <option value="transparent">Transparent</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <CardTitle>Digital Stamp Design</CardTitle>
                  <CardDescription>Choose stamp counts, icons, shapes, layout, and state colors.</CardDescription>
                </div>
                <StampIconSelector
                  config={form.stamp_config}
                  businessLogoUrl={form.design_config.campaign_logo_url || business.logo_url}
                  disabled={isReadOnly || isPublishedLocked}
                  error={errors.stamp_count}
                  onChange={(patch) => {
                    const nextStamp = { ...form.stamp_config, ...patch };
                    updateForm({
                      stamp_config: nextStamp,
                      reward_config: {
                        ...form.reward_config,
                        required_stamps: nextStamp.stamp_count,
                      },
                    });
                  }}
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <CardTitle>Reward Configuration</CardTitle>
                  <CardDescription>Define what customers earn once they complete this card.</CardDescription>
                </div>
                <RewardConfigurationForm
                  reward={form.reward_config}
                  stampCount={form.stamp_config.stamp_count}
                  errors={errors}
                  disabled={isReadOnly || isPublishedLocked}
                  onChange={(patch) =>
                    updateForm({
                      reward_config: { ...form.reward_config, ...patch },
                    })
                  }
                />
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <CardTitle>Multi-Branch Assignment</CardTitle>
                  <CardDescription>Select which active branches participate in this loyalty campaign.</CardDescription>
                </div>
                <BranchAssignmentSelector
                  branches={authorizedBranches}
                  mode={form.branch_assignment_mode}
                  selectedBranchIds={form.branch_ids}
                  error={errors.branch_ids}
                  disabled={isReadOnly}
                  onChangeMode={(mode) => updateForm({ branch_assignment_mode: mode })}
                  onChangeBranchIds={(ids) => updateForm({ branch_ids: ids })}
                />
              </div>
            )}

            {step === 6 && (
              <div className="space-y-6">
                <div>
                  <CardTitle>Review &amp; Publish</CardTitle>
                  <CardDescription>Verify all details before saving or publishing this loyalty campaign.</CardDescription>
                </div>

                {publishReadinessIssues.length > 0 && !isPublishedLocked && (
                  <ErrorState
                    title="Resolve before publishing"
                    description={publishReadinessIssues[0]}
                    action={
                      subSummary && subSummary.activeCampaignsCount >= subSummary.maxCampaigns ? (
                        <Link to="/business/subscription">
                          <Button variant="outline" size="sm">View Upgrade Options</Button>
                        </Link>
                      ) : undefined
                    }
                  />
                )}

                <div className="max-w-md mx-auto">
                  <LoyaltyCardPreview
                    businessName={business.business_name}
                    businessLogoUrl={business.logo_url}
                    campaignName={form.name}
                    design={form.design_config}
                    stamp={form.stamp_config}
                    reward={form.reward_config}
                    startsAt={form.starts_at}
                    endsAt={form.ends_at}
                    noExpiration={form.no_expiration}
                  />
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A] text-sm">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <dt className="text-xs font-semibold text-[#64748B]">Campaign Info</dt>
                      <button type="button" onClick={() => setStep(1)} className="text-xs font-semibold text-[#087F5B] hover:underline">Edit</button>
                    </div>
                    <dd className="font-semibold">{form.name || '—'}</dd>
                    <dd className="text-xs text-[#64748B]">{formatManilaDateRange(form.starts_at, form.ends_at, form.no_expiration)}</dd>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <dt className="text-xs font-semibold text-[#64748B]">Stamp &amp; Branding</dt>
                      <button type="button" onClick={() => setStep(3)} className="text-xs font-semibold text-[#087F5B] hover:underline">Edit</button>
                    </div>
                    <dd className="font-semibold tabular-nums">{form.stamp_config.stamp_count} stamps · {form.stamp_config.shape.replace('_', ' ')}</dd>
                    <dd className="text-xs text-[#64748B]">Icon: {form.stamp_config.icon.replace('_', ' ')}</dd>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <dt className="text-xs font-semibold text-[#64748B]">Reward Rules</dt>
                      <button type="button" onClick={() => setStep(4)} className="text-xs font-semibold text-[#087F5B] hover:underline">Edit</button>
                    </div>
                    <dd className="font-semibold">{resolveRewardPreviewSummary(form.reward_config)}</dd>
                    <dd className="text-xs text-[#64748B] tabular-nums">
                      Min purchase: {formatPhp(form.reward_config.minimum_purchase_php)} · Valid {form.reward_config.validity_days} days
                    </dd>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <dt className="text-xs font-semibold text-[#64748B]">Assigned Branches</dt>
                      <button type="button" onClick={() => setStep(5)} className="text-xs font-semibold text-[#087F5B] hover:underline">Edit</button>
                    </div>
                    <dd className="font-semibold tabular-nums">
                      {form.branch_ids.length} branch{form.branch_ids.length === 1 ? '' : 'es'} selected
                    </dd>
                    <dd className="text-xs text-[#64748B]">
                      {authorizedBranches
                        .filter((b) => form.branch_ids.includes(b.id))
                        .map((b) => b.branch_name)
                        .join(', ') || 'None assigned'}
                    </dd>
                  </div>
                </dl>

                {form.reward_config.terms_and_conditions && (
                  <div className="p-3.5 rounded-[12px] bg-[#FAFBF9] dark:bg-[#0F1C18] border border-[#E2E8E4] dark:border-[#233830] text-xs space-y-1">
                    <p className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">Terms &amp; Conditions</p>
                    <p className="text-[#64748B] dark:text-[#94ABA0] whitespace-pre-line">
                      {form.reward_config.terms_and_conditions}
                    </p>
                  </div>
                )}

                {dirty && (
                  <div className="flex items-center gap-2 text-xs text-[#B45309] dark:text-[#FBBF24]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>You have unsaved changes.</span>
                  </div>
                )}
              </div>
            )}

            {/* Wizard Footer Navigation */}
            <div className="pt-5 border-t border-[#EEF2EF] dark:border-[#1E312A] flex flex-wrap items-center justify-between gap-3">
              <Button
                variant="outline"
                size="md"
                disabled={step === 1}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                Back
              </Button>

              <div className="flex items-center gap-2">
                {step < 6 ? (
                  <Button
                    variant="primary"
                    size="md"
                    rightIcon={<ArrowRight className="w-4 h-4" />}
                    onClick={handleNext}
                  >
                    Next Step
                  </Button>
                ) : (
                  !isReadOnly &&
                  !isPublishedLocked && (
                    <Button
                      variant="primary"
                      size="md"
                      disabled={publishReadinessIssues.length > 0 || publishing}
                      loading={publishing}
                      leftIcon={<Rocket className="w-4 h-4" />}
                      onClick={() => setPublishOpen(true)}
                    >
                      Publish Campaign
                    </Button>
                  )
                )}
              </div>
            </div>
          </Card>

          {/* Right Sticky Live Preview (Desktop) */}
          {showStickyPreview && (
            <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-[96px]">
              <Card className="p-5 space-y-4">
                <div className="space-y-0.5">
                  <CardTitle>Live Card Preview</CardTitle>
                  <CardDescription>Updates immediately as you customize branding and stamps.</CardDescription>
                </div>
                <LoyaltyCardPreview
                  businessName={business.business_name}
                  businessLogoUrl={business.logo_url}
                  campaignName={form.name}
                  design={form.design_config}
                  stamp={form.stamp_config}
                  reward={form.reward_config}
                  startsAt={form.starts_at}
                  endsAt={form.ends_at}
                  noExpiration={form.no_expiration}
                />
              </Card>
            </aside>
          )}
        </div>
      </div>

      <CampaignPublishDialog
        open={publishOpen}
        campaignName={form.name}
        branchCount={form.branch_ids.length}
        loading={publishing}
        onClose={() => setPublishOpen(false)}
        onConfirm={() => void handleConfirmPublish()}
      />

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => {
          setDirty(false);
          navigate('/business/loyalty-cards');
        }}
        title="Discard unsaved changes?"
        description="You have unsaved edits in this campaign. Leaving now will discard them."
        confirmLabel="Discard Changes"
        destructive
      />
    </BusinessDashboardLayout>
  );
}
