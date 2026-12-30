import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import type { RewardPermissionKey } from '@/src/types/reward';

export function RewardPermissionGuard({
  requiredPermissions,
  fallbackTitle = 'Access Restricted',
  fallbackDescription = 'Your staff role does not include permission to access this reward redemption action.',
  children,
}: {
  requiredPermissions: RewardPermissionKey[];
  fallbackTitle?: string;
  fallbackDescription?: string;
  children: React.ReactNode;
}) {
  const { user, business, roles } = useAuth();

  if (!user || !business) {
    return (
      <div className="rounded-[20px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-[#D97706] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-[#14251F] dark:text-[#EDF4F0]">
          Business Workspace Required
        </h2>
        <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
          Sign in with an active business owner or authorized staff account to manage reward redemptions.
        </p>
      </div>
    );
  }

  // In hosted Supabase mode, backend RPCs enforce authoritative permissions directly
  if (isSupabaseConfigured) {
    if (roles.includes('business_owner') || roles.includes('staff')) {
      return <>{children}</>;
    }
    return (
      <div className="rounded-[20px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2]/60 dark:bg-[#2A1414]/60 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-[#DC2626] dark:text-[#F87171] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-[#991B1B] dark:text-[#FCA5A5]">
          {fallbackTitle}
        </h2>
        <p className="text-sm text-[#7F1D1D] dark:text-[#FECACA] max-w-md mx-auto">
          {fallbackDescription}
        </p>
      </div>
    );
  }

  let hasAccess = false;
  try {
    const access = resolveActorBusinessAccess(user.id, business.id);
    hasAccess =
      access.isOwner ||
      requiredPermissions.some((perm) => access.permissions.includes(perm));
  } catch {
    hasAccess = false;
  }

  if (!hasAccess) {
    return (
      <div className="rounded-[20px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2]/60 dark:bg-[#2A1414]/60 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-[#DC2626] dark:text-[#F87171] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-[#991B1B] dark:text-[#FCA5A5]">
          {fallbackTitle}
        </h2>
        <p className="text-sm text-[#7F1D1D] dark:text-[#FECACA] max-w-md mx-auto">
          {fallbackDescription}
        </p>
        <div className="pt-1">
          <Link to="/business/scanner">
            <Button variant="outline" size="sm">
              Return to Scanner
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
