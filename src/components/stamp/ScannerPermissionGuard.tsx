import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import type { BusinessPermissionKey } from '@/src/types/database';

/**
 * Guards scanner and stamp history pages against unauthorized staff or inactive businesses.
 * Backend RPCs remain the authoritative security boundary.
 */
export function ScannerPermissionGuard({
  requiredPermissions,
  children,
}: {
  requiredPermissions: BusinessPermissionKey[];
  children: React.ReactNode;
}) {
  const { user, business, roles } = useAuth();

  if (!user || !business) {
    return (
      <div className="rounded-[20px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#DC2626] dark:text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#991B1B] dark:text-[#FCA5A5]">
              No active business membership
            </h2>
            <p className="text-sm text-[#7F1D1D] dark:text-[#FECACA]">
              Your account is not currently linked to an active business workspace. Ask your business owner to invite you.
            </p>
          </div>
        </div>
        <Link to="/settings">
          <Button variant="outline" size="sm">Account Settings</Button>
        </Link>
      </div>
    );
  }

  // In hosted Supabase mode, backend RPCs enforce authoritative permissions directly
  if (isSupabaseConfigured) {
    if (roles.includes('business_owner') || roles.includes('staff')) {
      return <>{children}</>;
    }
    return (
      <div className="rounded-[20px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-6">
        <p className="text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
          You do not have permission to access the business QR scanner.
        </p>
      </div>
    );
  }

  let permitted = false;
  let denialReason = 'Your business role does not have permission to open this screen.';
  try {
    const access = resolveActorBusinessAccess(user.id, business.id);
    if (access.businessStatus === 'suspended') {
      denialReason = 'This business is currently suspended. Scanner operations are temporarily disabled.';
    } else if (
      access.isOwner ||
      requiredPermissions.some((p) => access.permissions.includes(p))
    ) {
      permitted = true;
    }
  } catch (err) {
    denialReason = err instanceof Error ? err.message : denialReason;
  }

  if (!permitted) {
    return (
      <div className="rounded-[20px] border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1414] p-6 space-y-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#DC2626] dark:text-[#F87171] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#991B1B] dark:text-[#FCA5A5]">
              Access restricted
            </h2>
            <p className="text-sm text-[#7F1D1D] dark:text-[#FECACA]">{denialReason}</p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
