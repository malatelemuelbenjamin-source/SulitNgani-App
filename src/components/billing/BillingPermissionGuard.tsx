import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { useAuth } from '@/src/contexts/AuthContext';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import {
  assertBusinessBillingAccess,
  assertSuperAdminBillingPermission,
} from '@/src/services/billing/billingStorage';
import type { BillingPermissionKey } from '@/src/types/billing';

export function BusinessBillingGuard({
  permission = 'billing.view',
  children,
}: {
  permission?: 'billing.view' | 'billing.manage';
  children: React.ReactNode;
}) {
  const { user, business } = useAuth();

  if (!user || !business) {
    return (
      <Card className="p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-[#DC2626] mx-auto" />
        <p className="text-sm font-semibold text-[#14251F] dark:text-[#EDF4F0]">
          Business owner access required
        </p>
        <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
          Sign in as the business owner to view subscription and billing details.
        </p>
      </Card>
    );
  }

  if (!isSupabaseConfigured) {
    try {
      assertBusinessBillingAccess(user.id, business.id, permission, { allowSuperAdmin: true });
    } catch (err) {
      return (
        <Card className="p-8 text-center space-y-3 max-w-lg mx-auto">
          <ShieldAlert className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
            Billing Access Restricted
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
            {err instanceof Error
              ? err.message
              : 'Staff accounts do not have billing access by default.'}
          </p>
          <div className="pt-2">
            <Link to="/business/scanner">
              <Button variant="outline" size="sm">Return to Counter</Button>
            </Link>
          </div>
        </Card>
      );
    }
  }

  return <>{children}</>;
}

export function AdminBillingGuard({
  permission = 'billing.plans.manage',
  children,
}: {
  permission?: BillingPermissionKey;
  children: React.ReactNode;
}) {
  const { user } = useAuth();

  if (!user) return null;

  if (!isSupabaseConfigured) {
    try {
      assertSuperAdminBillingPermission(user.id, permission);
    } catch (err) {
      return (
        <Card className="p-8 text-center space-y-3 max-w-lg mx-auto">
          <ShieldAlert className="w-8 h-8 text-[#DC2626] mx-auto" />
          <h2 className="text-base font-bold text-[#14251F] dark:text-[#EDF4F0]">
            Super Admin Billing Permission Required
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
            {err instanceof Error ? err.message : 'Unauthorized billing action.'}
          </p>
        </Card>
      );
    }
  }

  return <>{children}</>;
}
