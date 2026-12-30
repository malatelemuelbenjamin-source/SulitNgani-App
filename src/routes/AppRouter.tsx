import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from '@/src/components/ui/Feedback';
import { ProtectedRoute, RoleGuard } from '@/src/routes/RouteGuards';
import { LandingPage } from '@/src/pages/public/LandingPage';
import { NotFoundPage } from '@/src/pages/public/StatusPages';

const ExploreDirectoryPage = lazy(() =>
  import('@/src/pages/public/ExploreDirectoryPage').then((m) => ({
    default: m.ExploreDirectoryPage,
  }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/src/pages/public/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsOfServicePage = lazy(() =>
  import('@/src/pages/public/LegalPages').then((m) => ({ default: m.TermsOfServicePage }))
);

const LoginPage = lazy(() =>
  import('@/src/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterChoicePage = lazy(() =>
  import('@/src/pages/auth/RegisterChoicePage').then((m) => ({ default: m.RegisterChoicePage }))
);
const CustomerRegisterPage = lazy(() =>
  import('@/src/pages/auth/CustomerRegisterPage').then((m) => ({
    default: m.CustomerRegisterPage,
  }))
);
const BusinessRegisterPage = lazy(() =>
  import('@/src/pages/auth/BusinessRegisterPage').then((m) => ({
    default: m.BusinessRegisterPage,
  }))
);
const SuperAdminSetupPage = lazy(() =>
  import('@/src/pages/auth/SuperAdminSetupPage').then((m) => ({
    default: m.SuperAdminSetupPage,
  }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/src/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/src/pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const AuthCallbackPage = lazy(() =>
  import('@/src/pages/auth/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }))
);

const CustomerDashboardPage = lazy(() =>
  import('@/src/pages/customer/CustomerDashboardPage').then((m) => ({
    default: m.CustomerDashboardPage,
  }))
);
const CustomerWalletPage = lazy(() =>
  import('@/src/pages/customer/CustomerWalletPage').then((m) => ({
    default: m.CustomerWalletPage,
  }))
);
const CustomerRewardsCenterPage = lazy(() =>
  import('@/src/pages/customer/rewards/CustomerRewardsCenterPage').then((m) => ({
    default: m.CustomerRewardsCenterPage,
  }))
);
const CustomerRewardDetailPage = lazy(() =>
  import('@/src/pages/customer/rewards/CustomerRewardDetailPage').then((m) => ({
    default: m.CustomerRewardDetailPage,
  }))
);
const CustomerRewardClaimPage = lazy(() =>
  import('@/src/pages/customer/rewards/CustomerRewardClaimPage').then((m) => ({
    default: m.CustomerRewardClaimPage,
  }))
);
const CustomerRewardHistoryPage = lazy(() =>
  import('@/src/pages/customer/rewards/CustomerRewardHistoryPage').then((m) => ({
    default: m.CustomerRewardHistoryPage,
  }))
);
const CustomerReferralsPage = lazy(() =>
  import('@/src/pages/customer/CustomerActivityPages').then((m) => ({
    default: m.CustomerReferralsPage,
  }))
);
const CustomerHistoryPage = lazy(() =>
  import('@/src/pages/customer/CustomerActivityPages').then((m) => ({
    default: m.CustomerHistoryPage,
  }))
);
const CustomerNotificationsPage = lazy(() =>
  import('@/src/pages/customer/CustomerNotificationsPage').then((m) => ({
    default: m.CustomerNotificationsPage,
  }))
);
const CustomerOnboardingPage = lazy(() =>
  import('@/src/pages/customer/CustomerOnboardingPage').then((m) => ({
    default: m.CustomerOnboardingPage,
  }))
);
const CustomerExplorePage = lazy(() =>
  import('@/src/pages/customer/CustomerExplorePage').then((m) => ({
    default: m.CustomerExplorePage,
  }))
);
const CustomerBusinessDetailPage = lazy(() =>
  import('@/src/pages/customer/CustomerBusinessDetailPage').then((m) => ({
    default: m.CustomerBusinessDetailPage,
  }))
);
const CustomerCampaignDetailPage = lazy(() =>
  import('@/src/pages/customer/CustomerCampaignDetailPage').then((m) => ({
    default: m.CustomerCampaignDetailPage,
  }))
);
const CustomerCardDetailPage = lazy(() =>
  import('@/src/pages/customer/CustomerCardDetailPage').then((m) => ({
    default: m.CustomerCardDetailPage,
  }))
);
const CustomerWalletQrPage = lazy(() =>
  import('@/src/pages/customer/CustomerWalletQrPage').then((m) => ({
    default: m.CustomerWalletQrPage,
  }))
);
const CustomerWalletHistoryPage = lazy(() =>
  import('@/src/pages/customer/CustomerWalletHistoryPage').then((m) => ({
    default: m.CustomerWalletHistoryPage,
  }))
);
const CustomerProfilePage = lazy(() =>
  import('@/src/pages/customer/CustomerProfilePage').then((m) => ({
    default: m.CustomerProfilePage,
  }))
);
const CustomerSettingsPage = lazy(() =>
  import('@/src/pages/customer/CustomerSettingsPage').then((m) => ({
    default: m.CustomerSettingsPage,
  }))
);

const BusinessDashboardPage = lazy(() =>
  import('@/src/pages/business/BusinessDashboardPage').then((m) => ({
    default: m.BusinessDashboardPage,
  }))
);
const BusinessProfilePage = lazy(() =>
  import('@/src/pages/business/BusinessProfilePage').then((m) => ({
    default: m.BusinessProfilePage,
  }))
);
const BusinessBranchesPage = lazy(() =>
  import('@/src/pages/business/BusinessBranchesPage').then((m) => ({
    default: m.BusinessBranchesPage,
  }))
);
const BusinessCardsPage = lazy(() =>
  import('@/src/pages/business/BusinessCardsPage').then((m) => ({
    default: m.BusinessCardsPage,
  }))
);
const BusinessScannerPage = lazy(() =>
  import('@/src/pages/business/BusinessScannerPage').then((m) => ({
    default: m.BusinessScannerPage,
  }))
);
const StampHistoryPage = lazy(() =>
  import('@/src/pages/business/scanner/StampHistoryPage').then((m) => ({
    default: m.StampHistoryPage,
  }))
);
const StampTransactionDetailPage = lazy(() =>
  import('@/src/pages/business/scanner/StampTransactionDetailPage').then((m) => ({
    default: m.StampTransactionDetailPage,
  }))
);
const BusinessCustomersPage = lazy(() =>
  import('@/src/pages/business/BusinessInsightsPages').then((m) => ({
    default: m.BusinessCustomersPage,
  }))
);
const BusinessRewardRedeemPage = lazy(() =>
  import('@/src/pages/business/rewards/BusinessRewardRedeemPage').then((m) => ({
    default: m.BusinessRewardRedeemPage,
  }))
);
const BusinessRedemptionsPage = lazy(() =>
  import('@/src/pages/business/rewards/BusinessRedemptionsPage').then((m) => ({
    default: m.BusinessRedemptionsPage,
  }))
);
const BusinessRedemptionDetailPage = lazy(() =>
  import('@/src/pages/business/rewards/BusinessRedemptionDetailPage').then((m) => ({
    default: m.BusinessRedemptionDetailPage,
  }))
);
const BusinessPromotionsPage = lazy(() =>
  import('@/src/pages/business/BusinessPromotionsPage').then((m) => ({
    default: m.BusinessPromotionsPage,
  }))
);
const BusinessAnalyticsPage = lazy(() =>
  import('@/src/pages/business/BusinessInsightsPages').then((m) => ({
    default: m.BusinessAnalyticsPage,
  }))
);
const BusinessSubscriptionPage = lazy(() =>
  import('@/src/pages/business/BusinessSubscriptionPage').then((m) => ({
    default: m.BusinessSubscriptionPage,
  }))
);
const BusinessOnboardingPage = lazy(() =>
  import('@/src/pages/business/BusinessOnboardingPage').then((m) => ({
    default: m.BusinessOnboardingPage,
  }))
);
const BusinessBranchFormPage = lazy(() =>
  import('@/src/pages/business/BusinessBranchFormPage').then((m) => ({
    default: m.BusinessBranchFormPage,
  }))
);
const BusinessBranchDetailPage = lazy(() =>
  import('@/src/pages/business/BusinessBranchDetailPage').then((m) => ({
    default: m.BusinessBranchDetailPage,
  }))
);
const BusinessStaffPage = lazy(() =>
  import('@/src/pages/business/BusinessStaffPage').then((m) => ({
    default: m.BusinessStaffPage,
  }))
);
const BusinessStaffInvitationsPage = lazy(() =>
  import('@/src/pages/business/BusinessStaffInvitationsPage').then((m) => ({
    default: m.BusinessStaffInvitationsPage,
  }))
);
const BusinessStaffDetailPage = lazy(() =>
  import('@/src/pages/business/BusinessStaffDetailPage').then((m) => ({
    default: m.BusinessStaffDetailPage,
  }))
);
const BusinessPermissionsPage = lazy(() =>
  import('@/src/pages/business/BusinessPermissionsPage').then((m) => ({
    default: m.BusinessPermissionsPage,
  }))
);
const BusinessActivityPage = lazy(() =>
  import('@/src/pages/business/BusinessActivityPage').then((m) => ({
    default: m.BusinessActivityPage,
  }))
);
const BusinessNotificationsPage = lazy(() =>
  import('@/src/pages/business/BusinessNotificationsPage').then((m) => ({
    default: m.BusinessNotificationsPage,
  }))
);
const BusinessSettingsPage = lazy(() =>
  import('@/src/pages/business/BusinessSettingsPage').then((m) => ({
    default: m.BusinessSettingsPage,
  }))
);
const LoyaltyCardsDashboardPage = lazy(() =>
  import('@/src/pages/business/loyalty/LoyaltyCardsDashboardPage').then((m) => ({
    default: m.LoyaltyCardsDashboardPage,
  }))
);
const LoyaltyCardWizardPage = lazy(() =>
  import('@/src/pages/business/loyalty/LoyaltyCardWizardPage').then((m) => ({
    default: m.LoyaltyCardWizardPage,
  }))
);
const LoyaltyCardDetailPage = lazy(() =>
  import('@/src/pages/business/loyalty/LoyaltyCardDetailPage').then((m) => ({
    default: m.LoyaltyCardDetailPage,
  }))
);
const LoyaltyCardPreviewPage = lazy(() =>
  import('@/src/pages/business/loyalty/LoyaltyCardPreviewPage').then((m) => ({
    default: m.LoyaltyCardPreviewPage,
  }))
);

const SettingsPage = lazy(() =>
  import('@/src/pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/src/pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminAnalyticsPage = lazy(() =>
  import('@/src/pages/admin/AdminAnalyticsPage').then((m) => ({
    default: m.AdminAnalyticsPage,
  }))
);
const AdminBusinessesPage = lazy(() =>
  import('@/src/pages/admin/AdminBusinessesPage').then((m) => ({
    default: m.AdminBusinessesPage,
  }))
);
const AdminBusinessDetailPage = lazy(() =>
  import('@/src/pages/admin/AdminBusinessDetailPage').then((m) => ({
    default: m.AdminBusinessDetailPage,
  }))
);
const AdminVerificationPage = lazy(() =>
  import('@/src/pages/admin/AdminVerificationPage').then((m) => ({
    default: m.AdminVerificationPage,
  }))
);
const AdminUsersPage = lazy(() =>
  import('@/src/pages/admin/AdminUsersPage').then((m) => ({
    default: m.AdminUsersPage,
  }))
);
const AdminUserDetailPage = lazy(() =>
  import('@/src/pages/admin/AdminUserDetailPage').then((m) => ({
    default: m.AdminUserDetailPage,
  }))
);
const AdminMunicipalitiesPage = lazy(() =>
  import('@/src/pages/admin/AdminMunicipalitiesPage').then((m) => ({
    default: m.AdminMunicipalitiesPage,
  }))
);
const AdminPlansPage = lazy(() =>
  import('@/src/pages/admin/AdminPlansPage').then((m) => ({
    default: m.AdminPlansPage,
  }))
);
const AdminSubscriptionsPage = lazy(() =>
  import('@/src/pages/admin/AdminSubscriptionsPage').then((m) => ({
    default: m.AdminSubscriptionsPage,
  }))
);
const AdminNotificationsPage = lazy(() =>
  import('@/src/pages/admin/AdminNotificationsPage').then((m) => ({
    default: m.AdminNotificationsPage,
  }))
);
const AdminAuditLogsPage = lazy(() =>
  import('@/src/pages/admin/AdminAuditLogsPage').then((m) => ({
    default: m.AdminAuditLogsPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  }))
);
const AdminProfilePage = lazy(() =>
  import('@/src/pages/admin/AdminProfilePage').then((m) => ({
    default: m.AdminProfilePage,
  }))
);

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#F7F9F7] dark:bg-[#0B1512] flex items-center justify-center">
      <LoadingSpinner label="Loading page..." />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/explore" element={<ExploreDirectoryPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />

          {/* Authentication routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterChoicePage />} />
          <Route path="/register/customer" element={<CustomerRegisterPage />} />
          <Route path="/register/business" element={<BusinessRegisterPage />} />
          <Route path="/admin/setup" element={<SuperAdminSetupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />

          {/* Customer protected routes */}
          <Route
            path="/customer/dashboard"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerDashboardPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/wallet"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerWalletPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/rewards"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerRewardsCenterPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/rewards/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerRewardDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/rewards/:id/claim"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerRewardClaimPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/rewards/:id/history"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerRewardHistoryPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/referrals"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerReferralsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/history"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerHistoryPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/notifications"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerNotificationsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/onboarding"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerOnboardingPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/wallet/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerCardDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/wallet/:id/qr"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerWalletQrPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/wallet/:id/history"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerWalletHistoryPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/explore"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerExplorePage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/businesses/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerBusinessDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/loyalty-cards/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerCampaignDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/profile"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerProfilePage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/customer/settings"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['customer']}>
                  <CustomerSettingsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />

          {/* Business protected routes */}
          <Route
            path="/business/dashboard"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessDashboardPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/profile"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessProfilePage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/branches"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessBranchesPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/cards"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessCardsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/scanner"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <BusinessScannerPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/scanner/history"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <StampHistoryPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/scanner/transactions/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <StampTransactionDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/customers"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessCustomersPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/rewards"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <BusinessRedemptionsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/rewards/redeem"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <BusinessRewardRedeemPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/rewards/redemptions"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <BusinessRedemptionsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/rewards/redemptions/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner', 'staff']}>
                  <BusinessRedemptionDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/promotions"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessPromotionsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/analytics"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessAnalyticsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/subscription"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessSubscriptionPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/onboarding"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessOnboardingPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/branches/new"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessBranchFormPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/branches/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessBranchDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/branches/:id/edit"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessBranchFormPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/staff"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessStaffPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/staff/invitations"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessStaffInvitationsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/staff/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessStaffDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/permissions"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessPermissionsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/activity"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessActivityPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/notifications"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessNotificationsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/settings"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <BusinessSettingsPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          {/* Phase 4: Digital Loyalty Card Designer */}
          <Route
            path="/business/loyalty-cards"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <LoyaltyCardsDashboardPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/loyalty-cards/create"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <LoyaltyCardWizardPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/loyalty-cards/:id"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <LoyaltyCardDetailPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/loyalty-cards/:id/edit"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <LoyaltyCardWizardPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business/loyalty-cards/:id/preview"
            element={
              <ProtectedRoute>
                <RoleGuard allowedRoles={['business_owner']}>
                  <LoyaltyCardPreviewPage />
                </RoleGuard>
              </ProtectedRoute>
            }
          />

          {/* Super Admin protected routes (Phase 2) */}
          {[
            { path: '/admin/dashboard', el: <AdminDashboardPage /> },
            { path: '/admin/analytics', el: <AdminAnalyticsPage /> },
            { path: '/admin/businesses', el: <AdminBusinessesPage /> },
            { path: '/admin/businesses/:id', el: <AdminBusinessDetailPage /> },
            { path: '/admin/business-verification', el: <AdminVerificationPage /> },
            { path: '/admin/users', el: <AdminUsersPage /> },
            { path: '/admin/users/:id', el: <AdminUserDetailPage /> },
            { path: '/admin/municipalities', el: <AdminMunicipalitiesPage /> },
            { path: '/admin/plans', el: <AdminPlansPage /> },
            { path: '/admin/subscriptions', el: <AdminSubscriptionsPage /> },
            { path: '/admin/notifications', el: <AdminNotificationsPage /> },
            { path: '/admin/audit-logs', el: <AdminAuditLogsPage /> },
            { path: '/admin/settings', el: <AdminSettingsPage /> },
            { path: '/admin/profile', el: <AdminProfilePage /> },
          ].map(({ path, el }) => (
            <Route
              key={path}
              path={path}
              element={
                <ProtectedRoute>
                  <RoleGuard allowedRoles={['super_admin']}>{el}</RoleGuard>
                </ProtectedRoute>
              }
            />
          ))}

          {/* Shared authenticated settings */}
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
