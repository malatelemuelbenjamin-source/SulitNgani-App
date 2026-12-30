import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { resolveActorBusinessAccess } from '@/src/services/businessStore';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import type { AnalyticsPermissionKey } from '@/src/types/analytics';

export function AnalyticsPermissionGuard({
  requiredPermissions,
  fallbackTitle = 'Analytics Access Restricted',
  fallbackDescription = 'Your business role does not include permission to view this analytics module.',
  children,
}: {
  requiredPermissions: AnalyticsPermissionKey[];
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
          Sign in with an active business owner or authorized staff account to view business analytics.
        </p>
      </div>
    );
  }

  // Hosted Supabase enforces authoritative RBAC inside SECURITY DEFINER SQL RPCs
  if (isSupabaseConfigured) {
    if (roles.includes('business_owner') || roles.includes('staff')) {
      return <>{children}</>;
    }
    return (
      <div className="rounded-[20px] border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2]/60 dark:bg-[#2A1414]/60 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-[#DC2626] dark:text-[#F87171] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-bold text-[#991B1B] dark:text-[#FCA5A5]">{fallbackTitle}</h2>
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
        <h2 className="text-lg font-bold text-[#991B1B] dark:text-[#FCA5A5]">{fallbackTitle}</h2>
        <p className="text-sm text-[#7F1D1D] dark:text-[#FECACA] max-w-md mx-auto">
          {fallbackDescription}
        </p>
        <div className="pt-1">
          <Link to="/business/dashboard">
            <Button variant="outline" size="sm">
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function useCanExportAnalytics(): boolean {
  const { user, business, roles } = useAuth();
  if (!user || !business) return false;
  if (isSupabaseConfigured) {
    return roles.includes('business_owner');
  }
  try {
    const access = resolveActorBusinessAccess(user.id, business.id);
    return access.isOwner || access.permissions.includes('analytics.export');
  } catch {
    return false;
  }
}
