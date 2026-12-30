import { Check, Lock, ShieldCheck } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { useAuth } from '@/src/contexts/AuthContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useBusinessStore } from '@/src/hooks/useBusinessStore';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import {
  BUSINESS_PERMISSION_CATALOG,
  BUSINESS_STAFF_ROLE_LABELS,
  getRolePermissionsForBusiness,
  updateBusinessRolePermissions,
} from '@/src/services/businessStore';
import type { BusinessPermissionKey, BusinessStaffRole } from '@/src/types/database';

const EDITABLE_ROLES: Array<Exclude<BusinessStaffRole, 'business_owner'>> = [
  'branch_manager',
  'cashier',
  'staff',
  'viewer',
];

export function BusinessPermissionsPage() {
  const { user, business } = useAuth();
  const { showToast } = useToast();
  const bStore = useBusinessStore();

  useDocumentMeta({
    title: 'Permissions Matrix | SulitNgani Business',
    description: 'Configure role-based business permissions separately from platform admin roles.',
    noIndex: true,
  });

  if (!business || !user) return null;

  const matrix = getRolePermissionsForBusiness(bStore, business.id);
  const isOwner = business.owner_id === user.id;

  const togglePermission = (
    role: Exclude<BusinessStaffRole, 'business_owner'>,
    permKey: BusinessPermissionKey,
    isFuture?: boolean
  ) => {
    if (!isOwner || isFuture) return;
    const current = matrix[role] || [];
    const next = current.includes(permKey)
      ? current.filter((k) => k !== permKey)
      : [...current, permKey];
    try {
      updateBusinessRolePermissions({
        actorId: user.id,
        businessId: business.id,
        role,
        permissions: next,
      });
      showToast({
        type: 'success',
        title: 'Permission updated',
        description: `${BUSINESS_STAFF_ROLE_LABELS[role]} permissions saved.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Not allowed',
        description: err instanceof Error ? err.message : 'Unable to update permissions.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Permissions' },
      ]}
    >
      <div className="space-y-6">
        <div className="space-y-1 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Role &amp; Permission Matrix
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Business roles are strictly separate from platform Super Admin roles. Future loyalty permissions are locked until their corresponding phases launch.
          </p>
        </div>

        <Card className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E2E8E4] dark:border-[#233830] flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#087F5B] dark:text-[#34D399]" />
            <div>
              <CardTitle>Role Capabilities</CardTitle>
              <CardDescription>Business Owners always hold full authorized access within their own business.</CardDescription>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFBF9] dark:bg-[#101D18] border-b border-[#E2E8E4] dark:border-[#233830] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#8BA399]">
                  <th className="px-5 py-3 min-w-[240px]">Permission</th>
                  <th className="px-3 py-3 text-center">Owner</th>
                  {EDITABLE_ROLES.map((r) => (
                    <th key={r} className="px-3 py-3 text-center whitespace-nowrap">
                      {BUSINESS_STAFF_ROLE_LABELS[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A] text-sm">
                {BUSINESS_PERMISSION_CATALOG.map((perm) => (
                  <tr
                    key={perm.key}
                    className={perm.future ? 'bg-[#FAFBF9]/60 dark:bg-[#101D18]/40 opacity-75' : 'hover:bg-[#FAFBF9] dark:hover:bg-[#172822]'}
                  >
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#14251F] dark:text-[#EDF4F0] flex items-center gap-1.5">
                        {perm.future && <Lock className="w-3.5 h-3.5 text-[#64748B]" />}
                        <span>{perm.label}</span>
                        {perm.future && (
                          <span className="text-[10px] font-semibold text-[#64748B] uppercase">Future</span>
                        )}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">{perm.description}</p>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#D1FAE5] dark:bg-[#1A3B2E] text-[#087F5B] dark:text-[#34D399]">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    </td>
                    {EDITABLE_ROLES.map((role) => {
                      const enabled = (matrix[role] || []).includes(perm.key);
                      return (
                        <td key={role} className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={enabled}
                            disabled={!isOwner || Boolean(perm.future)}
                            aria-label={`${BUSINESS_STAFF_ROLE_LABELS[role]} - ${perm.label}`}
                            onChange={() => togglePermission(role, perm.key, perm.future)}
                            className="w-4 h-4 accent-[#087F5B] cursor-pointer disabled:cursor-not-allowed"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </BusinessDashboardLayout>
  );
}
