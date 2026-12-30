import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Input, Select, Textarea } from '@/src/components/ui/FormControls';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { OperatingHoursEditor } from '@/src/components/business/BusinessBadges';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useAdminStore } from '@/src/hooks/useAdminStore';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  BRANCH_TYPE_LABELS,
  createBusinessBranch,
  defaultOperatingHours,
  getActivePlanAndLimits,
  getBranchMetadata,
  updateBusinessBranch,
} from '@/src/services/businessStore';
import type { BranchOperationalStatus, BranchType, OperatingHourEntry } from '@/src/types/database';

export function BusinessBranchFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const db = useLocalDb();
  const adminStore = useAdminStore();
  const bStore = useBusinessStore();

  const existingBranch =
    isEdit && business ? db.branches.find((b) => b.id === id && b.business_id === business.id) || null : null;
  const existingMeta =
    existingBranch && business
      ? getBranchMetadata(bStore, existingBranch.id, business.id, false)
      : null;

  const planInfo = business ? getActivePlanAndLimits(business.id) : null;
  const atLimit = !isEdit && Boolean(planInfo && planInfo.branchesUsed >= planInfo.plan.max_branches);

  const [branchName, setBranchName] = useState(existingBranch?.branch_name || '');
  const [branchCode, setBranchCode] = useState(
    existingMeta?.branch_code || `BR-${String((planInfo?.branchesUsed || 0) + 1).padStart(2, '0')}`
  );
  const [branchType, setBranchType] = useState<BranchType>(existingMeta?.branch_type || 'regular');
  const [province, setProvince] = useState(existingMeta?.province || business?.province || 'Marinduque');
  const [municipality, setMunicipality] = useState(existingBranch?.municipality || business?.municipality || 'Boac');
  const [barangay, setBarangay] = useState(existingMeta?.barangay || '');
  const [address, setAddress] = useState(existingBranch?.address || '');
  const [contactNumber, setContactNumber] = useState(existingBranch?.phone || '');
  const [landmark, setLandmark] = useState(existingMeta?.landmark || '');
  const [description, setDescription] = useState(existingMeta?.description || '');
  const [latitude, setLatitude] = useState(existingMeta?.latitude != null ? String(existingMeta.latitude) : '');
  const [longitude, setLongitude] = useState(existingMeta?.longitude != null ? String(existingMeta.longitude) : '');
  const [isMainBranch, setIsMainBranch] = useState(existingMeta?.is_main_branch ?? (planInfo?.branchesUsed === 0));
  const [status, setStatus] = useState<BranchOperationalStatus>(existingMeta?.status || 'active');
  const [operatingHours, setOperatingHours] = useState<OperatingHourEntry[]>(
    existingMeta?.operating_hours || defaultOperatingHours()
  );

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useDocumentMeta({
    title: isEdit ? 'Edit Branch | SulitNgani' : 'New Branch | SulitNgani',
    description: 'Configure branch identity, address, contact info, and operating hours.',
    noIndex: true,
  });

  if (!business || !user) return null;

  const provinceObj = adminStore.provinces.find((p) => p.name === province) || adminStore.provinces[0];
  const muniOptions = adminStore.municipalities
    .filter((m) => !provinceObj || m.province_id === provinceObj.id)
    .map((m) => ({ value: m.name, label: m.name }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (branchName.trim().length < 2 || branchCode.trim().length < 2) {
      setError('Branch name and unique branch code are required.');
      return;
    }
    if (barangay.trim().length < 2 || address.trim().length < 4) {
      setError('Barangay and complete address are required.');
      return;
    }

    const latNum = latitude.trim() ? Number(latitude) : null;
    const lngNum = longitude.trim() ? Number(longitude) : null;
    if ((latNum !== null && Number.isNaN(latNum)) || (lngNum !== null && Number.isNaN(lngNum))) {
      setError('Latitude and longitude must be valid decimal numbers or left blank.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        actorId: user.id,
        businessId: business.id,
        branch_name: branchName,
        branch_code: branchCode,
        branch_type: branchType,
        province,
        municipality,
        barangay,
        address,
        contact_number: contactNumber,
        landmark,
        description,
        latitude: latNum,
        longitude: lngNum,
        is_main_branch: isMainBranch,
        status,
        operating_hours: operatingHours,
      };
      if (isEdit && id) {
        updateBusinessBranch({ ...payload, branchId: id });
        showToast({ type: 'success', title: 'Branch updated', description: `${branchName.trim()} saved.` });
        navigate(`/business/branches/${id}`);
      } else {
        const createdId = createBusinessBranch(payload);
        showToast({ type: 'success', title: 'Branch created', description: `${branchName.trim()} added.` });
        navigate(`/business/branches/${createdId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save branch.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Branches', to: '/business/branches' },
        { label: isEdit ? 'Edit Branch' : 'New Branch' },
      ]}
    >
      <div className="space-y-6 max-w-4xl">
        <Link
          to={isEdit && id ? `/business/branches/${id}` : '/business/branches'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#087F5B]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Branches
        </Link>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            {isEdit ? `Edit ${existingBranch?.branch_name || 'Branch'}` : 'Create New Branch'}
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Branch codes must be unique within your business. Coordinates are optional—never fabricate coordinates.
          </p>
        </div>

        {atLimit && planInfo && (
          <ErrorState
            title="Subscription branch limit reached"
            description={`Your ${planInfo.plan.name} plan allows ${planInfo.plan.max_branches} branch(es). Contact Super Admin or upgrade your plan before creating another branch.`}
            action={
              <Link to="/business/subscription">
                <Button variant="outline" size="sm">View Subscription</Button>
              </Link>
            }
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && <ErrorState description={error} />}

          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Branch Identity</CardTitle>
              <CardDescription>Automatically linked to {business.business_name}</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <Input label="Branch Name" required value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="e.g., Gasan Poblacion Branch" />
              </div>
              <Input label="Branch Code" required value={branchCode} onChange={(e) => setBranchCode(e.target.value.toUpperCase())} placeholder="e.g., BR-02" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Branch Type"
                value={branchType}
                onChange={(e) => setBranchType(e.target.value as BranchType)}
                options={(Object.keys(BRANCH_TYPE_LABELS) as BranchType[]).map((k) => ({
                  value: k,
                  label: BRANCH_TYPE_LABELS[k],
                }))}
              />
              <Select
                label="Operational Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BranchOperationalStatus)}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                ]}
              />
            </div>
            <label className="flex items-center gap-2.5 text-sm text-[#14251F] dark:text-[#EDF4F0] cursor-pointer">
              <input
                type="checkbox"
                checked={isMainBranch}
                onChange={(e) => setIsMainBranch(e.target.checked)}
                className="w-4 h-4 accent-[#087F5B]"
              />
              <span>Designate as Main Branch (replaces any previous Main Branch flag)</span>
            </label>
            <Textarea
              label="Branch Description (Optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Card>

          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Location &amp; Contact</CardTitle>
              <CardDescription>Complete street and barangay details</CardDescription>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Province"
                required
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                options={adminStore.provinces.map((p) => ({ value: p.name, label: p.name }))}
              />
              <Select
                label="Municipality"
                required
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                options={muniOptions}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Barangay" required value={barangay} onChange={(e) => setBarangay(e.target.value)} />
              <Input label="Contact Number" required value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="09XX XXX XXXX" />
            </div>
            <Input label="Complete Street Address" required value={address} onChange={(e) => setAddress(e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Landmark (Optional)" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
              <Input label="Latitude (Optional)" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="e.g., 13.4465" />
              <Input label="Longitude (Optional)" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="e.g., 121.8400" />
            </div>
          </Card>

          <Card className="space-y-4">
            <CardHeader className="mb-0">
              <CardTitle>Operating Hours</CardTitle>
              <CardDescription>Monday to Sunday schedule for this branch</CardDescription>
            </CardHeader>
            <OperatingHoursEditor hours={operatingHours} onChange={setOperatingHours} />
          </Card>

          <div className="flex justify-end gap-3">
            <Link to={isEdit && id ? `/business/branches/${id}` : '/business/branches'}>
              <Button type="button" variant="outline">Cancel</Button>
            </Link>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              disabled={atLimit}
              leftIcon={<Save className="w-4 h-4" />}
            >
              {isEdit ? 'Save Branch' : 'Create Branch'}
            </Button>
          </div>
        </form>
      </div>
    </BusinessDashboardLayout>
  );
}
