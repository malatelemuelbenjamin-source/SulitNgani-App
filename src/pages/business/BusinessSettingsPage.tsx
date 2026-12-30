import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { Avatar } from '@/src/components/ui/Feedback';
import { OperatingHoursEditor } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  getBusinessExtendedProfile,
  saveBusinessSettings,
} from '@/src/services/businessStore';
import type { OperatingHourEntry } from '@/src/types/database';

export function BusinessSettingsPage() {
  const { user, business, refreshAccount } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const db = useLocalDb();
  const bStore = useBusinessStore();

  const ext = business ? getBusinessExtendedProfile(bStore, business.id) : null;
  const branches = business ? db.branches.filter((b) => b.business_id === business.id) : [];

  const [businessName, setBusinessName] = useState(business?.business_name || '');
  const [description, setDescription] = useState(business?.description || '');
  const [defaultBranchId, setDefaultBranchId] = useState(ext?.default_branch_id || '');
  const [email, setEmail] = useState(ext?.email || '');
  const [contactNumber, setContactNumber] = useState(ext?.contact_number || '');
  const [facebookUrl, setFacebookUrl] = useState(ext?.facebook_url || '');
  const [websiteUrl, setWebsiteUrl] = useState(ext?.website_url || '');
  const [primaryColor, setPrimaryColor] = useState(ext?.primary_color || '#087F5B');
  const [secondaryColor, setSecondaryColor] = useState(ext?.secondary_color || '#F5B942');
  const [timezone, setTimezone] = useState(ext?.timezone || 'Asia/Manila');
  const [notifyApprovals, setNotifyApprovals] = useState(ext?.notify_approvals ?? true);
  const [notifyStaff, setNotifyStaff] = useState(ext?.notify_staff ?? true);
  const [notifySubscriptions, setNotifySubscriptions] = useState(ext?.notify_subscriptions ?? true);
  const [hours, setHours] = useState<OperatingHourEntry[]>(ext?.operating_hours || []);

  useEffect(() => {
    if (!business || !ext) return;
    setBusinessName(business.business_name);
    setDescription(business.description || '');
    setDefaultBranchId(ext.default_branch_id || branches[0]?.id || '');
    setEmail(ext.email);
    setContactNumber(ext.contact_number);
    setFacebookUrl(ext.facebook_url);
    setWebsiteUrl(ext.website_url);
    setPrimaryColor(ext.primary_color);
    setSecondaryColor(ext.secondary_color);
    setTimezone(ext.timezone);
    setNotifyApprovals(ext.notify_approvals);
    setNotifyStaff(ext.notify_staff);
    setNotifySubscriptions(ext.notify_subscriptions);
    setHours(ext.operating_hours);
  }, [business?.id]);

  useDocumentMeta({
    title: 'Business Settings | SulitNgani',
    description: 'Configure business defaults, operating hours, branding colors, and notifications.',
    noIndex: true,
  });

  if (!business || !user || !ext) return null;

  const handleSave = async () => {
    try {
      saveBusinessSettings({
        actorId: user.id,
        businessId: business.id,
        business_name: businessName,
        description,
        ext: {
          default_branch_id: defaultBranchId || null,
          email,
          contact_number: contactNumber,
          facebook_url: facebookUrl,
          website_url: websiteUrl,
          primary_color: primaryColor,
          secondary_color: secondaryColor,
          timezone,
          currency: 'PHP',
          notify_approvals: notifyApprovals,
          notify_staff: notifyStaff,
          notify_subscriptions: notifySubscriptions,
          operating_hours: hours,
        },
      });
      await refreshAccount();
      showToast({
        type: 'success',
        title: 'Settings saved',
        description: 'Business settings updated and logged.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Settings' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Business Settings
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Customize your business defaults, branding accents (separate from global SulitNgani identity), and operating hours.
            </p>
          </div>
          <Button variant="primary" size="sm" leftIcon={<Save className="w-4 h-4" />} onClick={() => void handleSave()}>
            Save Settings
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* GENERAL */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>General</CardTitle>
              <CardDescription>Identity and default operating branch</CardDescription>
            </CardHeader>
            <Input label="Business Name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            <Textarea label="Business Description" value={description} onChange={(e) => setDescription(e.target.value)} />
            <Select
              label="Default Branch"
              value={defaultBranchId}
              onChange={(e) => setDefaultBranchId(e.target.value)}
              options={
                branches.length > 0
                  ? branches.map((b) => ({ value: b.id, label: b.branch_name }))
                  : [{ value: '', label: 'No branches yet' }]
              }
            />
          </Card>

          {/* CONTACT */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Contact</CardTitle>
              <CardDescription>Primary business inquiries and social links</CardDescription>
            </CardHeader>
            <Input label="Business Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Contact Number" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} />
            <Input label="Facebook URL" type="url" value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} />
            <Input label="Website URL" type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
          </Card>

          {/* BRANDING */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Branding</CardTitle>
              <CardDescription>Merchant-scoped accent preview (does not override SulitNgani UI)</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Primary Color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
              <Input label="Secondary Color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} />
            </div>
            <div
              className="p-4 rounded-[14px] text-white flex items-center gap-3"
              style={{ background: `linear-gradient(135deg, ${primaryColor || '#087F5B'}, #052E26)` }}
            >
              <Avatar name={businessName || business.business_name} src={business.logo_url} size="md" />
              <div>
                <p className="font-bold text-sm">{businessName || business.business_name}</p>
                <p className="text-xs opacity-85" style={{ color: secondaryColor || '#F5B942' }}>
                  Business Brand Preview
                </p>
              </div>
            </div>
          </Card>

          {/* PREFERENCES */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Preferences</CardTitle>
              <CardDescription>Theme, timezone, currency (PHP), and alerts</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as 'light' | 'dark' | 'system')}
                options={[
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'system', label: 'System' },
                ]}
              />
              <Select
                label="Time Zone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                options={[
                  { value: 'Asia/Manila', label: 'Asia/Manila' },
                  { value: 'UTC', label: 'UTC' },
                ]}
              />
            </div>
            <div className="space-y-2.5 pt-2 text-sm">
              <label className="flex items-center justify-between cursor-pointer">
                <span>Verification &amp; approval alerts</span>
                <input type="checkbox" checked={notifyApprovals} onChange={(e) => setNotifyApprovals(e.target.checked)} className="w-4 h-4 accent-[#087F5B]" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Staff invitation acceptances</span>
                <input type="checkbox" checked={notifyStaff} onChange={(e) => setNotifyStaff(e.target.checked)} className="w-4 h-4 accent-[#087F5B]" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span>Subscription updates</span>
                <input type="checkbox" checked={notifySubscriptions} onChange={(e) => setNotifySubscriptions(e.target.checked)} className="w-4 h-4 accent-[#087F5B]" />
              </label>
            </div>
          </Card>

          {/* OPERATING HOURS */}
          <Card className="lg:col-span-2 space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Default Business Operating Hours</CardTitle>
              <CardDescription>Default weekly schedule (branches can customize their own hours individually)</CardDescription>
            </CardHeader>
            <OperatingHoursEditor hours={hours} onChange={setHours} />
          </Card>
        </div>
      </div>
    </BusinessDashboardLayout>
  );
}
