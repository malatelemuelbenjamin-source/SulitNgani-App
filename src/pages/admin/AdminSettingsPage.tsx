import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AdminShell } from '@/src/components/layout/AdminShell';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { adminUpdatePlatformSettings } from '@/src/services/adminStore';
import { formatShortDate } from '@/src/lib/utilities/helpers';
import type { LanguagePreference, PlatformSettings } from '@/src/types/database';

export function AdminSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const adminStore = useAdminStore();

  const [form, setForm] = useState<PlatformSettings>(adminStore.settings);

  useEffect(() => {
    setForm(adminStore.settings);
  }, [adminStore.settings]);

  useDocumentMeta({
    title: 'Platform Settings | SulitNgani Super Admin',
    description: 'Configure SulitNgani general, branding, registration, maintenance, and regional settings.',
    noIndex: true,
  });

  const handleSave = () => {
    if (!user) return;
    try {
      adminUpdatePlatformSettings(user.id, form);
      showToast({
        type: 'success',
        title: 'Settings saved',
        description: 'Platform configuration updated and recorded in audit logs.',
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
    <AdminShell
      breadcrumbs={[
        { label: 'Super Admin', to: '/admin/dashboard' },
        { label: 'Platform Settings' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
              Platform Settings
            </h1>
            <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
              Global settings persisted locally until connected to Supabase. Last updated {formatShortDate(adminStore.settings.updated_at)}.
            </p>
          </div>
          <Button variant="primary" size="sm" leftIcon={<Save className="w-4 h-4" />} onClick={handleSave}>
            Save Settings
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* General */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>General Information</CardTitle>
              <CardDescription>Core platform identity and support details</CardDescription>
            </CardHeader>
            <Input
              label="Platform Name"
              value={form.platform_name}
              onChange={(e) => setForm({ ...form, platform_name: e.target.value })}
            />
            <Input
              label="Official Tagline"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
            <Textarea
              label="Platform Description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <Input
              label="Support Email"
              type="email"
              placeholder="support@yourdomain.ph"
              value={form.support_email}
              onChange={(e) => setForm({ ...form, support_email: e.target.value })}
            />
          </Card>

          {/* Regional & Branding */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Regional &amp; Branding</CardTitle>
              <CardDescription>Defaults tailored for Philippines operations</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Default Country"
                value={form.default_country}
                onChange={(e) => setForm({ ...form, default_country: e.target.value })}
              />
              <Input
                label="Default Province"
                value={form.default_province}
                onChange={(e) => setForm({ ...form, default_province: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Select
                label="Timezone"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                options={[
                  { value: 'Asia/Manila', label: 'Asia/Manila' },
                  { value: 'UTC', label: 'UTC' },
                ]}
              />
              <Select
                label="Currency"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                options={[
                  { value: 'PHP', label: 'PHP (₱)' },
                  { value: 'USD', label: 'USD ($)' },
                ]}
              />
              <Select
                label="Default Language"
                value={form.default_language}
                onChange={(e) => setForm({ ...form, default_language: e.target.value as LanguagePreference })}
                options={[
                  { value: 'en', label: 'English' },
                  { value: 'fil', label: 'Filipino' },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Primary Color"
                value={form.primary_color}
                onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
              />
              <Input
                label="Accent Color"
                value={form.accent_color}
                onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
              />
            </div>
          </Card>

          {/* Registration & Maintenance */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Registration &amp; Maintenance</CardTitle>
              <CardDescription>Control public onboarding and announcement banners</CardDescription>
            </CardHeader>
            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Enable customer registration</span>
                <input
                  type="checkbox"
                  checked={form.enable_customer_registration}
                  onChange={(e) => setForm({ ...form, enable_customer_registration: e.target.checked })}
                  className="w-4 h-4 accent-[#087F5B]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Enable business registration</span>
                <input
                  type="checkbox"
                  checked={form.enable_business_registration}
                  onChange={(e) => setForm({ ...form, enable_business_registration: e.target.checked })}
                  className="w-4 h-4 accent-[#087F5B]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Require admin verification before public listing</span>
                <input
                  type="checkbox"
                  checked={form.require_business_approval}
                  onChange={(e) => setForm({ ...form, require_business_approval: e.target.checked })}
                  className="w-4 h-4 accent-[#087F5B]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="font-semibold text-[#D97706] dark:text-[#FBBF24]">Maintenance mode</span>
                <input
                  type="checkbox"
                  checked={form.maintenance_mode}
                  onChange={(e) => setForm({ ...form, maintenance_mode: e.target.checked })}
                  className="w-4 h-4 accent-[#D97706]"
                />
              </label>
            </div>
            <Textarea
              label="Maintenance Announcement"
              placeholder="Displayed when maintenance mode is active..."
              value={form.maintenance_announcement}
              onChange={(e) => setForm({ ...form, maintenance_announcement: e.target.value })}
            />
          </Card>

          {/* Subscription Defaults */}
          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Subscription Defaults</CardTitle>
              <CardDescription>Default behavior for manual subscription records</CardDescription>
            </CardHeader>
            <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
              <span>Enable subscription tracking</span>
              <input
                type="checkbox"
                checked={form.subscriptions_enabled}
                onChange={(e) => setForm({ ...form, subscriptions_enabled: e.target.checked })}
                className="w-4 h-4 accent-[#087F5B]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Default Plan Code"
                value={form.default_plan_code}
                onChange={(e) => setForm({ ...form, default_plan_code: e.target.value })}
                options={adminStore.plans.map((p) => ({ value: p.code, label: `${p.name} (${p.code})` }))}
              />
              <Input
                label="Default Trial Days"
                type="number"
                min={0}
                value={form.trial_duration_days}
                onChange={(e) => setForm({ ...form, trial_duration_days: Number(e.target.value) })}
              />
            </div>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
