import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Store, Upload } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { Avatar, EmptyState, ErrorState } from '@/src/components/ui/Feedback';
import { OperatingHoursEditor } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  ALLOWED_LOGO_MIME_TYPES,
  BUSINESS_CATEGORIES,
  MAX_LOGO_FILE_SIZE_BYTES,
} from '@/src/config/constants';
import {
  getOnboardingDraft,
  saveOnboardingDraft,
  submitBusinessOnboarding,
} from '@/src/services/businessStore';
import { uploadBusinessLogo } from '@/src/services/accountService';
import type { BusinessOnboardingDraft } from '@/src/types/database';

const STEPS = [
  'Business Identity',
  'Location',
  'Contact',
  'Operating Hours',
  'Main Branch',
  'Review & Submit',
];

export function BusinessOnboardingPage() {
  const navigate = useNavigate();
  const { user, business, refreshAccount } = useAuth();
  const { showToast } = useToast();
  const adminStore = useAdminStore();
  const bStore = useBusinessStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<BusinessOnboardingDraft | null>(() =>
    business ? getOnboardingDraft(bStore, business.id) : null
  );
  const [step, setStep] = useState<number>(() => draft?.current_step || 1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  useDocumentMeta({
    title: 'Business Onboarding | SulitNgani',
    description: 'Complete your 6-step SulitNgani business onboarding wizard.',
    noIndex: true,
  });

  if (!business || !user || !draft) {
    return (
      <BusinessDashboardLayout breadcrumbs={[{ label: 'Business' }, { label: 'Onboarding' }]}>
        <EmptyState
          icon={<Store className="w-6 h-6" />}
          title="No business account linked"
          description="Register a business account first to start onboarding."
        />
      </BusinessDashboardLayout>
    );
  }

  const update = (patch: Partial<BusinessOnboardingDraft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const persistProgress = (nextStep: number) => {
    try {
      saveOnboardingDraft(user.id, business.id, { ...draft, current_step: nextStep });
    } catch {
      // non-blocking draft save
    }
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (draft.business_name.trim().length < 2) return 'Enter your business name (at least 2 characters).';
      if (!draft.category) return 'Select a business category.';
    }
    if (s === 2) {
      if (!draft.province.trim() || !draft.municipality.trim()) return 'Select province and municipality.';
      if (draft.barangay.trim().length < 2) return 'Enter your barangay name.';
      if (draft.street_address.trim().length < 4) return 'Enter your street or complete business address.';
    }
    if (s === 3) {
      if (!draft.email.includes('@')) return 'Enter a valid business email address.';
      if (draft.contact_number.trim().length < 7) return 'Enter a valid business contact number.';
    }
    if (s === 5) {
      if (draft.main_branch_name.trim().length < 2) return 'Enter your main branch name.';
      if (draft.main_branch_address.trim().length < 4) return 'Enter your main branch address.';
    }
    return null;
  };

  const handleNext = () => {
    setError(null);
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    const next = Math.min(6, step + 1);
    setStep(next);
    persistProgress(next);
  };

  const handleBack = () => {
    setError(null);
    const prev = Math.max(1, step - 1);
    setStep(prev);
    persistProgress(prev);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_LOGO_MIME_TYPES.includes(file.type as (typeof ALLOWED_LOGO_MIME_TYPES)[number])) {
      setError('Choose a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > MAX_LOGO_FILE_SIZE_BYTES) {
      setError('Logo must be 2 MB or smaller.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const url = await uploadBusinessLogo(business.id, file);
      update({ logo_url: url });
      showToast({ type: 'success', title: 'Logo uploaded' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async () => {
    if (submitting) return;
    for (let s = 1; s <= 5; s++) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }
    setSubmitting(true);
    setError(null);
    try {
      submitBusinessOnboarding(user.id, business.id, draft);
      await refreshAccount();
      showToast({
        type: 'success',
        title: 'Onboarding submitted!',
        description: 'Your business is now pending Super Admin verification.',
      });
      navigate('/business/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit onboarding.');
    } finally {
      setSubmitting(false);
    }
  };

  const provinceObj = adminStore.provinces.find((p) => p.name === draft.province) || adminStore.provinces[0];
  const municipalityOptions = adminStore.municipalities
    .filter((m) => m.is_active && (!provinceObj || m.province_id === provinceObj.id))
    .map((m) => ({ value: m.name, label: m.name }));

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Onboarding Wizard' },
      ]}
    >
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Business Onboarding
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Complete these 6 steps to configure your business profile and submit for Super Admin verification. Your progress is saved automatically.
          </p>
        </div>

        {/* Progress indicator */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {STEPS.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = step > num;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  if (num < step) {
                    setStep(num);
                    persistProgress(num);
                  }
                }}
                className={`p-2.5 rounded-[10px] border text-left transition-colors ${
                  active
                    ? 'border-[#087F5B] bg-[#D1FAE5]/40 dark:bg-[#132920] text-[#064E3B] dark:text-[#A7F3D0]'
                    : done
                      ? 'border-[#087F5B]/40 bg-white dark:bg-[#14231E] text-[#087F5B] dark:text-[#34D399] cursor-pointer'
                      : 'border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#14231E] text-[#64748B]'
                }`}
              >
                <p className="text-[10px] font-bold uppercase tabular-nums">Step {num}</p>
                <p className="text-[11px] font-semibold truncate">{label}</p>
              </button>
            );
          })}
        </div>

        <Card className="p-6 space-y-5">
          <CardHeader className="mb-0">
            <CardTitle>
              Step {step}: {STEPS[step - 1]}
            </CardTitle>
          </CardHeader>

          {error && <ErrorState description={error} />}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar name={draft.business_name || 'SN'} src={draft.logo_url} size="xl" />
                <div className="space-y-1.5">
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void handleLogoUpload(e)} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    leftIcon={uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  >
                    {uploading ? 'Uploading...' : 'Upload Logo'}
                  </Button>
                  <p className="text-xs text-[#64748B]">PNG, JPG, or WebP · Max 2 MB</p>
                </div>
              </div>
              <Input label="Business Name" required value={draft.business_name} onChange={(e) => update({ business_name: e.target.value })} />
              <Select
                label="Business Category"
                required
                value={draft.category}
                onChange={(e) => update({ category: e.target.value })}
                options={BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
              <Textarea
                label="Business Description"
                placeholder="Briefly describe your products or services..."
                value={draft.description}
                onChange={(e) => update({ description: e.target.value })}
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Province"
                  required
                  value={draft.province}
                  onChange={(e) => update({ province: e.target.value })}
                  options={adminStore.provinces.map((p) => ({ value: p.name, label: p.name }))}
                />
                <Select
                  label="Municipality"
                  required
                  value={draft.municipality}
                  onChange={(e) => update({ municipality: e.target.value })}
                  options={municipalityOptions}
                />
              </div>
              <Input
                label="Barangay"
                required
                placeholder="Enter your barangay name"
                helperText="Verified barangay directory lookup is not bundled yet; enter your exact barangay manually."
                value={draft.barangay}
                onChange={(e) => update({ barangay: e.target.value })}
              />
              <Input
                label="Street / Complete Business Address"
                required
                placeholder="Building, street name, sitio"
                value={draft.street_address}
                onChange={(e) => update({ street_address: e.target.value })}
              />
              <Input
                label="Landmark (Optional)"
                placeholder="e.g., Near Boac Town Plaza"
                value={draft.landmark}
                onChange={(e) => update({ landmark: e.target.value })}
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Business Email"
                  type="email"
                  required
                  value={draft.email}
                  onChange={(e) => update({ email: e.target.value })}
                />
                <Input
                  label="Contact Number"
                  required
                  placeholder="09XX XXX XXXX"
                  value={draft.contact_number}
                  onChange={(e) => update({ contact_number: e.target.value })}
                />
              </div>
              <Input
                label="Facebook Page URL (Optional)"
                type="url"
                placeholder="https://facebook.com/yourpage"
                value={draft.facebook_url}
                onChange={(e) => update({ facebook_url: e.target.value })}
              />
              <Input
                label="Website URL (Optional)"
                type="url"
                placeholder="https://yourbusiness.ph"
                value={draft.website_url}
                onChange={(e) => update({ website_url: e.target.value })}
              />
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <CardDescription>Set your standard weekly business operating schedule.</CardDescription>
              <OperatingHoursEditor
                hours={draft.operating_hours}
                onChange={(operating_hours) => update({ operating_hours })}
              />
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <Input
                label="Main Branch Name"
                required
                value={draft.main_branch_name}
                onChange={(e) => update({ main_branch_name: e.target.value })}
              />
              <Input
                label="Main Branch Address"
                required
                placeholder={`${draft.street_address || 'Street'}, ${draft.barangay || 'Barangay'}, ${draft.municipality}`}
                value={draft.main_branch_address}
                onChange={(e) => update({ main_branch_address: e.target.value })}
              />
              <Input
                label="Main Branch Contact Number"
                placeholder={draft.contact_number || '09XX XXX XXXX'}
                value={draft.main_branch_phone}
                onChange={(e) => update({ main_branch_phone: e.target.value })}
              />
              <div className="pt-2 space-y-2">
                <p className="text-sm font-medium text-[#14251F] dark:text-[#EDF4F0]">
                  Main Branch Operating Hours
                </p>
                <OperatingHoursEditor
                  hours={draft.main_branch_hours}
                  onChange={(main_branch_hours) => update({ main_branch_hours })}
                />
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-4 text-sm">
              <div className="p-4 rounded-[12px] border border-[#E2E8E4] dark:border-[#233830] bg-[#FAFBF9] dark:bg-[#0F1C18] space-y-2">
                <div className="flex items-center gap-3">
                  <Avatar name={draft.business_name} src={draft.logo_url} size="md" />
                  <div>
                    <p className="font-bold text-[#14251F] dark:text-[#EDF4F0]">{draft.business_name}</p>
                    <p className="text-xs text-[#64748B]">{draft.category}</p>
                  </div>
                </div>
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                  {draft.description || 'No description provided.'}
                </p>
                <div className="pt-2 border-t border-[#E2E8E4] dark:border-[#233830] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <p><strong>Location:</strong> {draft.street_address}, Brgy. {draft.barangay}, {draft.municipality}, {draft.province}</p>
                  <p><strong>Contact:</strong> {draft.email} · {draft.contact_number}</p>
                  <p><strong>Main Branch:</strong> {draft.main_branch_name}</p>
                  <p><strong>Verification:</strong> Reviewed by Super Admin after submission</p>
                </div>
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
                By submitting, you confirm these details are accurate. Your business status remains controlled by SulitNgani Super Administrators.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#EEF2EF] dark:border-[#1E312A]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={step === 1 || submitting}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={handleBack}
            >
              Back
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  persistProgress(step);
                  showToast({ type: 'info', title: 'Draft saved', description: 'You can resume onboarding anytime.' });
                }}
              >
                Save Draft
              </Button>
              {step < 6 ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={handleNext}
                >
                  Next Step
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={submitting}
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => void handleSubmit()}
                >
                  Submit for Verification
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </BusinessDashboardLayout>
  );
}
