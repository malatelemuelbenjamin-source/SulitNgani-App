import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/contexts/AuthContext';
import { LoadingSpinner } from '@/src/components/ui/Feedback';
import type { AppRole } from '@/src/types/database';
import { AccessDeniedPage } from '@/src/pages/public/StatusPages';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] flex items-center justify-center">
        <LoadingSpinner label="Verifying your session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: AppRole[];
  children: React.ReactNode;
}) {
  const { roles, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] flex items-center justify-center">
        <LoadingSpinner label="Checking permissions..." />
      </div>
    );
  }

  if (roles.length === 0) {
    return <Navigate to="/auth/callback" replace />;
  }

  const permitted = allowedRoles.some((role) => roles.includes(role));
  if (!permitted) {
    return <AccessDeniedPage />;
  }

  return <>{children}</>;
}
