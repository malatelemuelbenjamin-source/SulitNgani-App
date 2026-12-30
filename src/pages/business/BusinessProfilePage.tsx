import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Store, Trash2, Upload } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { Avatar, EmptyState, ErrorState } from '@/src/components/ui/Feedback';
import { ConfirmDialog } from '@/src/components/ui/Modal';
import { BusinessStatusBadge } from '@/src/components/business/BusinessBadges';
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
import { uploadBusinessLogo } from '@/src/services/accountService';
import {
  getBusinessExtendedProfile,
  saveBusinessProfileAndExtensions,
} from '@/src/services/businessStore';
import { getLatestVerificationForBusiness } from '@/src/services/adminStore';

export function BusinessProfilePage() {
  const { user, business, refreshAccount } = useAuth();
  const { showToast } = useToast();
  const adminStore = useAdminStore();
  const bStore = useBusinessStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ext = business ? getBusinessExtendedProfile(bStore, business.id) : null;
  const verification = business
    ? getLatestVerificationForBusiness(adminStore, business.id, business.status, business.created_at)
    : null;

  const [name, setName] = useState(business?.business_name || '');
  const [category, setCategory] = useState(business?.category || 'Coffee Shops');
  const [description, setDescription] = useState(business?.description || '');
  const [logoUrl, setLogoUrl] = useState<string | null>(business?.logo_url || null);
  const [province, setProvince] = useState(business?.province || 'Marinduque');
  const [municipality, setMunicipality] = useState(business?.municipality || 'Boac');
  const [barangay, setBarangay] = useState(ext?.barangay || '');
  const [streetAddress, setStreetAddress] = useState(ext?.street_address || '');
  const [landmark, setLandmark] = useState(ext?.landmark || '');
  const [email, setEmail] = useState(ext?.email || '');
  const [contactNumber, setContactNumber] = useState(ext?.contact_number || '');
  const [facebookUrl, setFacebookUrl] = useState(ext?.facebook_url || '');
  const [websiteUrl, setWebsiteUrl] = useState(ext?.website_url || '');

  const [isDirty, setIsDirty] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  useDocumentMeta({
    title: 'Business Profile | SulitNgani',
    description: 'Manage your complete business identity, contact info, location, and live preview.',
    noIndex: true,
  });

  useEffect(() => {
    if (!business || !ext) return;
    setName(business.business_name);
    setCategory(business.category);
    setDescription(business.description || '');
    setLogoUrl(business.logo_url);
    setProvince(business.province);
    setMunicipality(business.municipality);
    setBarangay(ext.barangay);
    setStreetAddress(ext.street_address);
    setLandmark(ext.landmark);
    setEmail(ext.email);
    setContactNumber(ext.contact_number);
    setFacebookUrl(ext.facebook_url);
    setWebsiteUrl(ext.website_url);
    setIsDirty(false);
  }, [business?.id]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  if (!business || !user || !ext) {
    return (
      <BusinessDashboardLayout breadcrumbs={[{ label: 'Business' }, { label: 'Business Profile' }]}>
        <EmptyState
          icon={<Store className="w-6 h-6" />}
          title="No business profile found"
          description="Complete onboarding first to edit your business identity."
        />
      </BusinessDashboardLayout>
    );
  }

  const mark = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setIsDirty(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (name.trim().length < 2) {
      setSaveError('Business name must be at least 2 characters.');
      return;
    }
    try {
      const res = saveBusinessProfileAndExtensions({
        actorId: user.id,
        businessId: business.id,
        business_name: name,
        category,
        municipality,
        province,
        description: description || null,
        logo_url: logoUrl,
        ext: {
          email,
          contact_number: contactNumber,
          facebook_url: facebookUrl,
          website_url: websiteUrl,
          barangay,
          street_address: streetAddress,
          landmark,
        },
      });
      await refreshAccount();
      setIsDirty(false);
      showToast({
        type: res.triggeredReReview ? 'info' : 'success',
        title: res.triggeredReReview ? 'Profile saved · Re-review triggered' : 'Business profile saved',
        description: res.triggeredReReview
          ? 'Identity changes on a verified business were queued for Super Admin review.'
          : 'Your latest business details have been saved.',
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save business profile.');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_LOGO_MIME_TYPES.includes(file.type as (typeof ALLOWED_LOGO_MIME_TYPES)[number])) {
      setSaveError('Please select a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > MAX_LOGO_FILE_SIZE_BYTES) {
      setSaveError('Logo image must be 2 MB or smaller.');
      return;
    }
    setLogoUploading(true);
    setSaveError(null);
    try {
      const uploaded = await uploadBusinessLogo(business.id, file);
      setLogoUrl(uploaded);
      setIsDirty(true);
      showToast({ type: 'success', title: 'Logo ready', description: 'Click Save Changes to publish.' });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setLogoUploading(false);
      e.target.value = '';
    }
  };

  const handleCancel = () => {
    if (isDirty) {
      setDiscardOpen(true);
      return;
    }
  };

  const provinceObj = adminStore.provinces.find((p) => p.name === province) || adminStore.provinces[0];
  const muniOptions = adminStore.municipalities
    .filter((m) => !provinceObj || m.province_id === provinceObj.id)
    .map((m) => ({ value: m.name, label: m.name }));

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Business Profile' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Business Profile
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Manage your identity, contact info, location, and live directory preview.
            </p>
          </div>
          {isDirty && (
            <span className="text-xs font-semibold text-[#D97706] dark:text-[#FBBF24]">
              Unsaved changes
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handleSave(e)} className="lg:col-span-7 space-y-6">
            {saveError && <ErrorState description={saveError} />}

            {/* Section A: Business Identity */}
            <Card className="space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>A. Business Identity</CardTitle>
                <CardDescription>Changing name, category, or town on a verified business flags re-review.</CardDescription>
              </CardHeader>
              <div className="flex flex-wrap items-center gap-4">
                <Avatar name={name || business.business_name} src={logoUrl} size="xl" />
                <div className="space-y-2">
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void handleLogoUpload(e)} />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={logoUploading}
                      onClick={() => fileInputRef.current?.click()}
                      leftIcon={logoUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    >
                      {logoUploading ? 'Uploading...' : 'Upload Logo'}
                    </Button>
                    {logoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        leftIcon={<Trash2 className="w-4 h-4 text-[#DC2626]" />}
                        onClick={() => mark(setLogoUrl)(null)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">PNG, JPG, or WebP · Max 2 MB</p>
                </div>
              </div>
              <Input label="Business Name" required value={name} onChange={(e) => mark(setName)(e.target.value)} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Category"
                  required
                  value={category}
                  onChange={(e) => mark(setCategory)(e.target.value)}
                  options={BUSINESS_CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
                <Input label="Business Slug (Read-only)" value={business.business_slug} disabled />
              </div>
              <Textarea
                label="Business Description"
                value={description}
                onChange={(e) => mark(setDescription)(e.target.value)}
                helperText={`${description.length}/400 characters`}
              />
            </Card>

            {/* Section B: Contact Information */}
            <Card className="space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>B. Contact Information</CardTitle>
                <CardDescription>How customers and administrators reach your business</CardDescription>
              </CardHeader>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Business Email" type="email" value={email} onChange={(e) => mark(setEmail)(e.target.value)} />
                <Input label="Contact Number" value={contactNumber} onChange={(e) => mark(setContactNumber)(e.target.value)} placeholder="09XX XXX XXXX" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Facebook Page URL" type="url" value={facebookUrl} onChange={(e) => mark(setFacebookUrl)(e.target.value)} placeholder="https://facebook.com/..." />
                <Input label="Website URL" type="url" value={websiteUrl} onChange={(e) => mark(setWebsiteUrl)(e.target.value)} placeholder="https://..." />
              </div>
            </Card>

            {/* Section C: Business Location */}
            <Card className="space-y-4">
              <CardHeader className="mb-0">
                <CardTitle>C. Business Location</CardTitle>
                <CardDescription>Primary registered address</CardDescription>
              </CardHeader>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Province"
                  value={province}
                  onChange={(e) => mark(setProvince)(e.target.value)}
                  options={adminStore.provinces.map((p) => ({ value: p.name, label: p.name }))}
                />
                <Select
                  label="Municipality"
                  value={municipality}
                  onChange={(e) => mark(setMunicipality)(e.target.value)}
                  options={muniOptions}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Barangay" value={barangay} onChange={(e) => mark(setBarangay)(e.target.value)} />
                <Input label="Landmark (Optional)" value={landmark} onChange={(e) => mark(setLandmark)(e.target.value)} />
              </div>
              <Input label="Street / Complete Address" value={streetAddress} onChange={(e) => mark(setStreetAddress)(e.target.value)} />
            </Card>

            {/* Section D: Business Status */}
            <Card className="space-y-2">
              <CardTitle>D. Business Status (Read-only)</CardTitle>
              <CardDescription>Verification status is strictly managed by Super Administrators.</CardDescription>
              <div className="pt-1">
                <BusinessStatusBadge status={business.status} verificationStatus={verification?.status} />
              </div>
            </Card>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={handleCancel} disabled={!isDirty}>
                Cancel Changes
              </Button>
              <Button type="submit" variant="primary" disabled={!isDirty}>
                Save Changes
              </Button>
            </div>
          </form>

          {/* Section E: Live Preview */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-3">
            <h2 className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
              E. Live Business Preview
            </h2>
            <Card className="space-y-4">
              <div className="flex items-center gap-3.5">
                <Avatar name={name || business.business_name} src={logoUrl} size="lg" />
                <div className="min-w-0">
                  <p className="text-lg font-bold truncate text-[#14251F] dark:text-[#EDF4F0]">
                    {name || business.business_name}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{category}</p>
                </div>
              </div>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                {description.trim() || 'Add a short description so customers immediately recognize your shop.'}
              </p>
              <div className="pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] space-y-2 text-xs text-[#64748B] dark:text-[#94ABA0]">
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#087F5B] shrink-0" />
                  <span>
                    {streetAddress ? `${streetAddress}, ` : ''}
                    {barangay ? `Brgy. ${barangay}, ` : ''}
                    {municipality}, {province}
                  </span>
                </p>
                {contactNumber && <p>Contact: {contactNumber}</p>}
                {email && <p>Email: {email}</p>}
              </div>
              <div className="pt-3 border-t border-[#EEF2EF] dark:border-[#1E312A] flex items-center justify-between">
                <span className="text-xs text-[#64748B]">Status</span>
                <BusinessStatusBadge status={business.status} verificationStatus={verification?.status} />
              </div>
            </Card>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        onConfirm={() => {
          setName(business.business_name);
          setCategory(business.category);
          setDescription(business.description || '');
          setLogoUrl(business.logo_url);
          setProvince(business.province);
          setMunicipality(business.municipality);
          setBarangay(ext.barangay);
          setStreetAddress(ext.street_address);
          setLandmark(ext.landmark);
          setEmail(ext.email);
          setContactNumber(ext.contact_number);
          setFacebookUrl(ext.facebook_url);
          setWebsiteUrl(ext.website_url);
          setIsDirty(false);
          setDiscardOpen(false);
        }}
        title="Discard unsaved changes?"
        description="Your edits will be reverted to the last saved business profile."
        confirmLabel="Discard"
        destructive
      />
    </BusinessDashboardLayout>
  );
}
