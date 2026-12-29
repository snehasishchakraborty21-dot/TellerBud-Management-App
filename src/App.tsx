import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { ProductionSafetyGate } from './components/auth/ProductionSafetyGate';
import {
  getPostAuthLandingPath,
  isProductionBuild,
} from './config/productionSafety';
import { resolveExecutivePostLoginPath } from './auth/executiveLoginRedirect';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { SetupPasscodePage } from './pages/SetupPasscodePage';
import { DashboardPage } from './pages/DashboardPage';
import { BusinessOwnerDashboardPage } from './pages/BusinessOwnerDashboardPage';
import { CustomerWithdrawalsPage } from './pages/CustomerWithdrawalsPage';
import { CustomerWithdrawalDetailPage } from './pages/CustomerWithdrawalDetailPage';
import { CashFloatRequestsPage } from './pages/CashFloatRequestsPage';
import { CashFloatRequestDetailPage } from './pages/CashFloatRequestDetailPage';
import { AgentLiquidityPage } from './pages/AgentLiquidityPage';
import { AgentLiquidityDetailPage } from './pages/AgentLiquidityDetailPage';
import { WalkInTransactionsPage } from './pages/WalkInTransactionsPage';
import { WalkInDetailPage } from './pages/WalkInDetailPage';
import { MobileMoneyTransactionsPage } from './pages/MobileMoneyTransactionsPage';
import { BusinessOwnerMobileMoneyPage } from './pages/BusinessOwnerMobileMoneyPage';
import { BusinessOwnerMobileMoneyDetailPage } from './pages/BusinessOwnerMobileMoneyDetailPage';
import { AgentsPage } from './pages/AgentsPage';
import { AgentDetailPage } from './pages/AgentDetailPage';
import { AdminAgentsPage } from './pages/AdminAgentsPage';
import { AdminTellerBudEmployeeDetailPage } from './pages/AdminTellerBudEmployeeDetailPage';
import { AttendanceEndOfDayPage } from './pages/AttendanceEndOfDayPage';
import { AttendanceDetailPage } from './pages/AttendanceDetailPage';
import { EndOfDayDetailPage } from './pages/EndOfDayDetailPage';
import { EndOfDayDeclarationDetailPage } from './pages/EndOfDayDeclarationDetailPage';
import { BusinessProfilePage } from './pages/BusinessProfilePage';
import { EditBusinessProfilePage } from './pages/EditBusinessProfilePage';
import { GlobalWalletPage } from './pages/GlobalWalletPage';
import { GlobalWalletAddFundsPage } from './pages/GlobalWalletAddFundsPage';
import { GlobalWalletRequestWithdrawalPage } from './pages/GlobalWalletRequestWithdrawalPage';
import { WalletLedgerPage } from './pages/WalletLedgerPage';
import { LedgerEntryDetailPage } from './pages/LedgerEntryDetailPage';
import { AllTransactionsPage } from './pages/AllTransactionsPage';
import { TransactionDetailPage } from './pages/TransactionDetailPage';
import { ChargesCommissionsPage } from './pages/ChargesCommissionsPage';
import { ChargeCommissionDetailPage } from './pages/ChargeCommissionDetailPage';
import { AgentRevenueDetailPage } from './pages/AgentRevenueDetailPage';
import { BusinessChargesRevenueDetailPage } from './pages/BusinessChargesRevenueDetailPage';
import { BusinessOwnerNotificationsPage } from './pages/BusinessOwnerNotificationsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { NotificationDetailsPage } from './pages/NotificationDetailsPage';
import { ChatReportPage } from './pages/communication/ChatReportPage';
import { ChatDetailPage } from './pages/communication/ChatDetailPage';
import { LiveOperationsPage } from './pages/LiveOperationsPage';
import { CustomerRequestsPage } from './pages/CustomerRequestsPage';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerProfilePage } from './pages/CustomerProfilePage';
import { BusinessesPage } from './pages/BusinessesPage';
import { BusinessDetailsPage } from './pages/BusinessDetailsPage';
import { BusinessOnboardingPage } from './pages/BusinessOnboardingPage';
import { BusinessOnboardingDetailPage } from './pages/BusinessOnboardingDetailPage';
import { TabletPhysicalOnboardingPage } from './pages/TabletPhysicalOnboardingPage';
import { ExecutiveAssignmentsPage } from './pages/ExecutiveAssignmentsPage';
import { WebsiteBusinessSignUpPage } from './pages/WebsiteBusinessSignUpPage';
import { CustomerWalletsPage } from './pages/CustomerWalletsPage';
import { CustomerWalletDetailPage } from './pages/CustomerWalletDetailPage';
import { CreditCustomerWalletPage } from './pages/CreditCustomerWalletPage';
import { BusinessGlobalWalletsPage } from './pages/BusinessGlobalWalletsPage';
import { BusinessGlobalWalletDetailPage } from './pages/BusinessGlobalWalletDetailPage';
import { WalletFundingPage } from './pages/WalletFundingPage';
import { WalletFundingDetailPage } from './pages/WalletFundingDetailPage';
import { ApiLedgerReconciliationPage } from './pages/ApiLedgerReconciliationPage';
import { ApiLedgerReconciliationDetailPage } from './pages/ApiLedgerReconciliationDetailPage';
import { GenericPageScaffold } from './pages/GenericPageScaffold';
import { VendorsPage } from './pages/VendorsPage';
import { VendorDetailsPage } from './pages/VendorDetailsPage';
import { VendorEligibilityPage } from './pages/VendorEligibilityPage';
import { ServiceModesPage } from './pages/ServiceModesPage';
import { ServiceModeDetailPage } from './pages/ServiceModeDetailPage';
import { RevenueSplitSettingsPage } from './pages/RevenueSplitSettingsPage';
import { SystemSettingsPage } from './pages/SystemSettingsPage';
import { ProvincesCitiesPage } from './pages/ProvincesCitiesPage';
import { StoresBoothsPage } from './pages/organization/StoresBoothsPage';
import { UsersRolesPage } from './pages/organization/UsersRolesPage';
import { BalanceAdjustmentsPage } from './pages/organization/BalanceAdjustmentsPage';
import { DeviceManagementPage } from './pages/organization/DeviceManagementPage';
import { AdminDeviceAllocationPage } from './pages/organization/AdminDeviceAllocationPage';
import { SuperAdminProviderConfigurationPage } from './pages/SuperAdminProviderConfigurationPage';
import { SuperAdminBoothReceivingReviewPage } from './pages/SuperAdminBoothReceivingReviewPage';
import {
  OwnerBoothReceivingNumbersPage,
  OwnerBoothReceivingRegisterPage,
} from './pages/OwnerBoothReceivingNumbersPage';
import { CashPickupDisputesQueuePage } from './pages/CashPickupDisputesQueuePage';
import { CashPickupDisputeDetailPage } from './pages/CashPickupDisputeDetailPage';
import { VendorProvider } from './context/VendorContext';
import { BusinessOwnerDateProvider } from './context/BusinessOwnerDateContext';
import {
  SUPER_ADMIN_NAVIGATION_CONFIG,
  BUSINESS_OWNER_NAVIGATION_CONFIG,
} from './config/navigation';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { LoadingState } from './components/common/LoadingState';

/**
 * Root Redirect Handler: Routes authenticated users to their respective dashboard,
 * or unauthenticated users to the /login screen.
 */
function RootRedirect() {
  const { currentUser, isCheckingAuth } = useAuth();
  if (isCheckingAuth) {
    return <LoadingState message="Loading portal..." />;
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role === 'super_admin' && currentUser.authSource === 'firebase') {
    return <Navigate to={getPostAuthLandingPath('super_admin')} replace />;
  }
  if (currentUser.role === 'executive' && currentUser.authSource === 'firebase') {
    return <Navigate to={getPostAuthLandingPath('executive')} replace />;
  }
  return <Navigate to={getPostAuthLandingPath(currentUser.role)} replace />;
}

/**
 * Public Login Route Guard: If already authenticated, redirect to appropriate dashboard.
 */
function PublicLoginRoute() {
  const { currentUser, isCheckingAuth } = useAuth();
  const location = useLocation();
  if (isCheckingAuth) {
    return <LoadingState message="Loading portal..." />;
  }
  if (currentUser) {
    if (currentUser.role === 'super_admin' && currentUser.authSource === 'firebase') {
      return <Navigate to={getPostAuthLandingPath('super_admin')} replace />;
    }
    if (currentUser.role === 'executive' && currentUser.authSource === 'firebase') {
      return (
        <Navigate
          to={resolveExecutivePostLoginPath(
            (location.state as { from?: unknown } | null)?.from
          )}
          replace
        />
      );
    }
    return <Navigate to={getPostAuthLandingPath(currentUser.role)} replace />;
  }
  return <LoginPage />;
}

/**
 * Legacy Path Resolver: Redirects older non-prefixed paths to role-scoped paths.
 */
function LegacyRedirect({ defaultSuperAdminPath, defaultBusinessOwnerPath }: { defaultSuperAdminPath: string; defaultBusinessOwnerPath: string }) {
  const { currentUser, isCheckingAuth } = useAuth();
  if (isCheckingAuth) {
    return <LoadingState message="Redirecting..." />;
  }
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role === 'super_admin' && currentUser.authSource === 'firebase') {
    return (
      <Navigate
        to={
          isProductionBuild()
            ? getPostAuthLandingPath('super_admin')
            : defaultSuperAdminPath
        }
        replace
      />
    );
  }
  if (currentUser.role === 'executive' && currentUser.authSource === 'firebase') {
    return <Navigate to={getPostAuthLandingPath('executive')} replace />;
  }
  if (
    (currentUser.role === 'business_owner' ||
      currentUser.role === 'business_admin') &&
    currentUser.authSource === 'firebase'
  ) {
    return (
      <Navigate to={getPostAuthLandingPath(currentUser.role)} replace />
    );
  }
  if (isProductionBuild()) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={defaultBusinessOwnerPath} replace />;
}

function TellerbudAdminBusinessIdRedirect() {
  const { businessId, id } = useParams<{ businessId?: string; id?: string }>();
  return <Navigate to={`/super-admin/people/businesses/${businessId || id}`} replace />;
}

function WalletFundingLegacyRedirect() {
  const { fundingId } = useParams<{ fundingId?: string }>();
  return <Navigate to={`/super-admin/wallet-funding/${fundingId || ''}`} replace />;
}

function AppRoutes() {
  // TellerBud Admin custom routes that have explicit page implementations
  const superAdminCustomPaths = [
    '/super-admin/dashboard',
    '/super-admin/operations/requests',
    '/super-admin/operations/booth-receiving-numbers',
    '/super-admin/operations/transaction-verification',
    '/super-admin/configuration/cash-pickup-providers',
    '/super-admin/wallets/customers',
    '/super-admin/customer-wallets',
    '/super-admin/wallets/credit-customer-wallet',
    '/super-admin/wallets/add-funds',
    '/super-admin/wallets/funding',
    '/super-admin/wallet-funding',
    '/super-admin/wallets/customer-withdrawals',
    '/super-admin/wallets/withdrawals',
    '/super-admin/wallets/business-agent',
    '/super-admin/business-global-wallets',
    '/business-global-wallets',
    '/super-admin/wallets/ledger',
    '/super-admin/wallet-ledger',
    '/wallet-ledger',
    '/super-admin/wallets/reconciliation',
    '/super-admin/wallets/reconciliation/:reconciliationId',
    '/super-admin/api-ledger-reconciliation',
    '/api-ledger-reconciliation',
    '/api-ledger-reconciliation/:reconciliationId',
    '/super-admin/operations/agent-to-agent-liquidity',
    '/super-admin/operations/agent-liquidity',
    '/super-admin/mobile-money-transactions',
    '/super-admin/walk-in-transactions',
    '/super-admin/operations/walk-in',
    '/super-admin/people/customers',
    '/super-admin/people/agents',
    '/super-admin/customers',
    '/super-admin/people/businesses',
    '/super-admin/people/business-onboarding',
    '/super-admin/people/business-onboarding/:id',
    '/super-admin/people/business-onboarding/:id/tablet-onboarding',
    '/super-admin/businesses',
    '/super-admin/business-onboarding',
    '/business-onboarding',
    '/super-admin/transactions/all',
    '/super-admin/transactions',
    '/transactions/all',
    '/transactions',
    '/super-admin/transactions/commissions',
    '/super-admin/transactions/charges-commissions',
    '/super-admin/charges-commissions',
    '/charges-commissions',
    '/super-admin/configuration/vendors',
    '/configuration/vendors',
    '/super-admin/configuration/vendors/:vendorId',
    '/configuration/vendors/:vendorId',
    '/super-admin/configuration/vendor-eligibility',
    '/configuration/vendor-eligibility',
    '/super-admin/vendor-eligibility',
    '/vendor-eligibility',
    '/super-admin/configuration/service-modes',
    '/super-admin/configuration/revenue-split',
    '/configuration/service-modes',
    '/super-admin/configuration/service-modes/:serviceId',
    '/configuration/service-modes/:serviceId',
    '/super-admin/service-modes',
    '/service-modes',
    '/service-modes/:serviceId',
    '/super-admin/configuration/notifications',
    '/configuration/notifications',
    '/super-admin/notifications',
    '/notifications',
    '/super-admin/configuration/settings',
    '/configuration/settings',
    '/super-admin/settings',
    '/settings',
    '/super-admin/configuration/provinces-cities',
    '/configuration/provinces-cities',
    '/super-admin/configuration/devices',
    '/configuration/devices',
  ];

  const superAdminScaffolds = SUPER_ADMIN_NAVIGATION_CONFIG.flatMap((g) =>
    g.items.filter((item) => !superAdminCustomPaths.includes(item.path))
  );

  // Business Owner custom routes that have explicit page implementations
  const businessOwnerCustomPaths = [
    '/business-owner/dashboard',
    '/business-owner/operations/live',
    '/business-owner/operations/transaction-verification',
    '/business-owner/live',
    '/business-owner/operations/cash-float-requests',
    '/business-owner/operations/agent-to-agent-liquidity',
    '/business-owner/mobile-money-transactions',
    '/business-owner/walk-in-transactions',
    '/business-owner/operations/walk-in',
    '/business-owner/agents',
    '/business-owner/people/agents',
    '/business-owner/attendance-end-of-day',
    '/business-owner/people/attendance',
    '/business-owner/business-profile',
    '/business-owner/business-profile/edit',
    '/business-owner/people/business-profile',
    '/business-owner/people/business-profile/edit',
    '/business-owner/organization/stores',
    '/business-owner/organization/receiving-numbers',
    '/business-owner/organization/users',
    '/business-owner/organization/balance-adjustments',
    '/business-owner/organization/devices',
    '/business-owner/organization/audit-trail',
    '/business-owner/wallets/global-wallet',
    '/business-owner/global-wallet',
    '/business-owner/global-wallet/add-funds',
    '/business-owner/wallets/global-wallet/add-funds',
    '/business-owner/global-wallet/request-withdrawal',
    '/business-owner/wallets/global-wallet/request-withdrawal',
    '/business-owner/wallets/ledger',
    '/business-owner/wallets/business-agent',
    '/business-owner/transactions/all',
    '/business-owner/transactions',
    '/business-owner/transactions/commissions',
    '/business-owner/transactions/charges-commissions',
    '/business-owner/communication/notifications',
    '/business-owner/communication/chat-report',
    '/business-owner/notifications',
  ];

  const businessOwnerScaffolds = BUSINESS_OWNER_NAVIGATION_CONFIG.flatMap((g) =>
    g.items.filter((item) => !businessOwnerCustomPaths.includes(item.path))
  );

  return (
    <Routes>
      {/* Root Route */}
      <Route path="/" element={<RootRedirect />} />

      {/* Login Route */}
      <Route path="/login" element={<PublicLoginRoute />} />

      {/* Business Owner single-use passcode setup (email link) */}
      <Route path="/portal/setup-passcode" element={<SetupPasscodePage />} />

      {/* Website Business Owner Sign Up Form Routes */}
      <Route path="/business-signup" element={<WebsiteBusinessSignUpPage />} />
      <Route path="/website/signup" element={<WebsiteBusinessSignUpPage />} />
      <Route path="/website/business-signup" element={<WebsiteBusinessSignUpPage />} />

      {/* TellerBud Admin Protected Portal */}
      <Route
        path="/super-admin"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Live Operations -> Redirected to Customer Requests */}
        <Route path="operations/live" element={<Navigate to="/super-admin/operations/requests" replace />} />
        <Route path="operations/live/*" element={<Navigate to="/super-admin/operations/requests" replace />} />
        <Route path="live" element={<Navigate to="/super-admin/operations/requests" replace />} />
        <Route path="live/*" element={<Navigate to="/super-admin/operations/requests" replace />} />

        {/* Customer Requests */}
        <Route path="operations/requests" element={<CustomerRequestsPage />} />
        <Route
          path="operations/transaction-verification"
          element={<CashPickupDisputesQueuePage />}
        />
        <Route
          path="operations/transaction-verification/:customerId/:requestId/:disputeId"
          element={<CashPickupDisputeDetailPage />}
        />
        <Route
          path="operations/booth-receiving-numbers"
          element={<SuperAdminBoothReceivingReviewPage />}
        />
        <Route
          path="operations/booth-receiving-numbers/:businessId/:storeId/:boothId/:vendorCode"
          element={<SuperAdminBoothReceivingReviewPage />}
        />
        <Route path="customer-requests" element={<Navigate to="/super-admin/operations/requests" replace />} />
        <Route path="operations/customer-requests" element={<Navigate to="/super-admin/operations/requests" replace />} />

        {/* Removed Sections -> Safe Redirects to Dashboard */}
        <Route path="operations/matching" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="operations/matching/*" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="matching" element={<Navigate to="/super-admin/dashboard" replace />} />

        <Route path="operations/cash-float-requests" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="operations/cash-float-requests/*" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="cash-float-requests" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="cash-float-requests/*" element={<Navigate to="/super-admin/dashboard" replace />} />

        <Route path="people/attendance" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="people/attendance/*" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="attendance" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="attendance/*" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="attendance-end-of-day" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="attendance-end-of-day/*" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="people/attendance-end-of-day" element={<Navigate to="/super-admin/dashboard" replace />} />
        <Route path="people/attendance-end-of-day/*" element={<Navigate to="/super-admin/dashboard" replace />} />

        {/* Customer Wallets */}
        <Route path="wallets/customers" element={<CustomerWalletsPage />} />
        <Route
          path="wallets/credit-customer-wallet"
          element={<CreditCustomerWalletPage />}
        />
        <Route path="wallets/customers/:walletId" element={<CustomerWalletDetailPage />} />
        <Route path="customer-wallets" element={<Navigate to="/super-admin/wallets/customers" replace />} />
        <Route path="customer-wallets/:walletId" element={<CustomerWalletDetailPage />} />

        {/* Wallet Funding */}
        <Route path="wallets/add-funds" element={<WalletFundingPage />} />
        <Route path="wallets/add-funds/:fundingId" element={<WalletFundingDetailPage />} />
        <Route path="wallets/funding" element={<Navigate to="/super-admin/wallets/add-funds" replace />} />
        <Route path="wallets/funding/:fundingId" element={<WalletFundingDetailPage />} />
        <Route path="wallet-funding" element={<Navigate to="/super-admin/wallets/add-funds" replace />} />
        <Route path="wallet-funding/:fundingId" element={<WalletFundingDetailPage />} />

        {/* Customer Withdrawals */}
        <Route path="wallets/customer-withdrawals" element={<CustomerWithdrawalsPage />} />
        <Route path="wallets/customer-withdrawals/:reference" element={<CustomerWithdrawalDetailPage />} />
        <Route path="wallets/withdrawals" element={<Navigate to="/super-admin/wallets/customer-withdrawals" replace />} />

        {/* Business Global Wallets */}
        <Route path="wallets/business-agent" element={<BusinessGlobalWalletsPage />} />
        <Route path="wallets/business-agent/:businessId" element={<BusinessGlobalWalletDetailPage />} />
        <Route path="business-global-wallets" element={<BusinessGlobalWalletsPage />} />
        <Route path="business-global-wallets/:walletId" element={<BusinessGlobalWalletDetailPage />} />

        {/* Wallet Ledger */}
        <Route path="wallets/ledger" element={<WalletLedgerPage />} />
        <Route path="wallets/ledger/:ledgerEntryId" element={<LedgerEntryDetailPage />} />
        <Route path="wallet-ledger" element={<WalletLedgerPage />} />
        <Route path="wallet-ledger/:ledgerEntryId" element={<LedgerEntryDetailPage />} />

        {/* API & Ledger Reconciliation */}
        <Route path="wallets/reconciliation" element={<ApiLedgerReconciliationPage />} />
        <Route path="wallets/reconciliation/:reconciliationId" element={<ApiLedgerReconciliationDetailPage />} />
        <Route path="api-ledger-reconciliation" element={<Navigate to="/super-admin/wallets/reconciliation" replace />} />
        <Route path="api-ledger-reconciliation/:reconciliationId" element={<ApiLedgerReconciliationDetailPage />} />

        {/* Agent to Agent Liquidity */}
        <Route path="operations/agent-to-agent-liquidity" element={<AgentLiquidityPage />} />
        <Route path="operations/agent-to-agent-liquidity/:reference" element={<AgentLiquidityDetailPage />} />
        <Route path="operations/agent-liquidity" element={<Navigate to="/super-admin/operations/agent-to-agent-liquidity" replace />} />

        {/* Mobile Money (broader prototype) + Agent-Reported Walk-In Activity */}
        <Route path="mobile-money-transactions" element={<MobileMoneyTransactionsPage />} />
        <Route path="mobile-money-transactions/:reference" element={<MobileMoneyTransactionsPage />} />
        <Route path="walk-in-transactions" element={<WalkInTransactionsPage />} />
        <Route path="walk-in-transactions/:reference" element={<WalkInDetailPage />} />
        <Route path="operations/walk-in" element={<Navigate to="/super-admin/walk-in-transactions" replace />} />

        {/* Customers */}
        <Route path="people/customers" element={<CustomersPage />} />
        <Route path="people/customers/:id" element={<CustomerProfilePage />} />
        <Route path="customers" element={<Navigate to="/super-admin/people/customers" replace />} />
        <Route path="customers/:id" element={<CustomerProfilePage />} />

        {/* Businesses & Business Onboarding */}
        <Route path="people/businesses" element={<BusinessesPage />} />
        <Route path="people/businesses/add" element={<Navigate to="/super-admin/people/business-onboarding" replace />} />
        <Route path="people/businesses/:id" element={<BusinessDetailsPage />} />
        <Route path="businesses" element={<Navigate to="/super-admin/people/businesses" replace />} />
        <Route path="businesses/add" element={<Navigate to="/super-admin/people/business-onboarding" replace />} />
        <Route path="businesses/:id" element={<BusinessDetailsPage />} />

        {/* Business Onboarding Dedicated Full-Width Experience */}
        <Route path="people/business-onboarding" element={<BusinessOnboardingPage />} />
        <Route path="people/business-onboarding/:id" element={<BusinessOnboardingDetailPage />} />
        <Route path="people/business-onboarding/:id/tablet-onboarding" element={<TabletPhysicalOnboardingPage />} />
        <Route path="business-onboarding" element={<Navigate to="/super-admin/people/business-onboarding" replace />} />
        <Route path="business-onboarding/:id" element={<BusinessOnboardingDetailPage />} />
        <Route path="business-onboarding/:id/tablet-onboarding" element={<TabletPhysicalOnboardingPage />} />

        {/* Live Super Admin TellerBud Employees list and detail. */}
        <Route path="people/agents" element={<AdminAgentsPage />} />
        <Route
          path="people/agents/:executiveId"
          element={<AdminTellerBudEmployeeDetailPage />}
        />
        <Route path="agents" element={<Navigate to="/super-admin/people/agents" replace />} />
        <Route
          path="agents/:id"
          element={<Navigate to="/super-admin/people/agents" replace />}
        />

        {/* All Transactions */}
        <Route path="transactions/all" element={<AllTransactionsPage />} />
        <Route path="transactions/all/:transactionId" element={<TransactionDetailPage />} />
        <Route path="transactions/:transactionId" element={<TransactionDetailPage />} />
        <Route path="transactions" element={<Navigate to="/super-admin/transactions/all" replace />} />

        {/* Charges & Revenue */}
        <Route path="transactions/commissions" element={<ChargesCommissionsPage />} />
        <Route path="transactions/commissions/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="transactions/commissions/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="transactions/commissions/:recordId" element={<ChargeCommissionDetailPage />} />
        <Route path="transactions/charges-commissions" element={<ChargesCommissionsPage />} />
        <Route path="charges-commissions" element={<ChargesCommissionsPage />} />
        <Route path="charges-commissions/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="charges-commissions/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="charges-commissions/:recordId" element={<ChargeCommissionDetailPage />} />
        <Route path="transactions/charges-revenue" element={<ChargesCommissionsPage />} />
        <Route path="transactions/charges-revenue/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="transactions/charges-revenue/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="charges-revenue" element={<ChargesCommissionsPage />} />
        <Route path="charges-revenue/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="charges-revenue/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="charges-revenue/:recordId" element={<ChargeCommissionDetailPage />} />

        {/* Configuration: Vendors */}
        <Route path="configuration/vendors" element={<VendorsPage />} />
        <Route path="configuration/vendors/:vendorId" element={<VendorDetailsPage />} />
        <Route path="vendors/:vendorId" element={<VendorDetailsPage />} />
        <Route path="vendors" element={<Navigate to="/super-admin/configuration/vendors" replace />} />

        {/* Configuration: Vendor Eligibility */}
        <Route path="configuration/vendor-eligibility" element={<VendorEligibilityPage />} />
        <Route path="vendor-eligibility" element={<Navigate to="/super-admin/configuration/vendor-eligibility" replace />} />

        {/* Configuration: Service Modes */}
        <Route path="configuration/service-modes" element={<ServiceModesPage />} />
        <Route path="configuration/service-modes/:serviceId" element={<ServiceModeDetailPage />} />
        <Route path="service-modes/:serviceId" element={<ServiceModeDetailPage />} />
        <Route path="service-modes" element={<Navigate to="/super-admin/configuration/service-modes" replace />} />

        {/* Configuration: Revenue Split Settings */}
        <Route path="configuration/revenue-split" element={<RevenueSplitSettingsPage />} />
        <Route path="configuration/revenue-split-settings" element={<RevenueSplitSettingsPage />} />
        <Route path="revenue-split" element={<Navigate to="/super-admin/configuration/revenue-split" replace />} />
        <Route path="revenue-split-settings" element={<Navigate to="/super-admin/configuration/revenue-split" replace />} />

        {/* Configuration: Notifications */}
        <Route path="configuration/notifications" element={<NotificationsPage />} />
        <Route path="configuration/notifications/:notificationId" element={<NotificationDetailsPage />} />
        <Route path="notifications" element={<Navigate to="/super-admin/configuration/notifications" replace />} />
        <Route path="notifications/:notificationId" element={<NotificationDetailsPage />} />

        {/* Configuration: System Settings */}
        <Route path="configuration/settings" element={<SystemSettingsPage />} />
        <Route path="settings" element={<Navigate to="/super-admin/configuration/settings" replace />} />

        {/* Configuration: Provinces & Cities */}
        <Route
          path="configuration/provinces-cities"
          element={<ProvincesCitiesPage />}
        />
        <Route
          path="provinces-cities"
          element={
            <Navigate to="/super-admin/configuration/provinces-cities" replace />
          }
        />

        {/* Configuration: Provider Configuration */}
        <Route
          path="configuration/cash-pickup-providers"
          element={<SuperAdminProviderConfigurationPage />}
        />
        <Route
          path="configuration/cash-pickup-providers/:vendorCode"
          element={<SuperAdminProviderConfigurationPage />}
        />

        {/* Configuration: Device Allocation */}
        <Route path="configuration/devices" element={<AdminDeviceAllocationPage />} />
        <Route path="devices" element={<Navigate to="/super-admin/configuration/devices" replace />} />

        {/* TellerBud Admin Scaffold Modules */}
        {superAdminScaffolds.map((item) => {
          const subPath = item.path.replace('/super-admin/', '');
          return (
            <React.Fragment key={item.id}>
              <Route
                path={subPath}
                element={<GenericPageScaffold title={item.label} />}
              />
            </React.Fragment>
          );
        })}
      </Route>

      {/* Business Owner & Business Admin Protected Portal */}
      <Route
        path="/business-owner"
        element={
          <ProtectedRoute allowedRoles={['business_owner', 'business_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/business-owner/dashboard" replace />} />
        <Route path="dashboard" element={<BusinessOwnerDashboardPage />} />

        {/* Live Operations (Scoped to Business) */}
        <Route path="operations/live" element={<LiveOperationsPage />} />
        <Route
          path="operations/transaction-verification"
          element={<CashPickupDisputesQueuePage />}
        />
        <Route
          path="operations/transaction-verification/:customerId/:requestId/:disputeId"
          element={<CashPickupDisputeDetailPage />}
        />
        <Route path="live" element={<Navigate to="/business-owner/operations/live" replace />} />

        {/* Cash / Float Requests (Scoped to Business) */}
        <Route path="operations/cash-float-requests" element={<CashFloatRequestsPage />} />
        <Route path="operations/cash-float-requests/:reference" element={<CashFloatRequestDetailPage />} />
        <Route path="cash-float-requests" element={<CashFloatRequestsPage />} />
        <Route path="cash-float-requests/:reference" element={<CashFloatRequestDetailPage />} />

        {/* Agent to Agent Liquidity (Scoped to Business) */}
        <Route path="operations/agent-to-agent-liquidity" element={<AgentLiquidityPage />} />
        <Route path="operations/agent-to-agent-liquidity/:reference" element={<AgentLiquidityDetailPage />} />
        <Route path="agent-to-agent-liquidity" element={<AgentLiquidityPage />} />
        <Route path="agent-to-agent-liquidity/:reference" element={<AgentLiquidityDetailPage />} />

        {/* Mobile Money (broader prototype) + Agent-Reported Walk-In Activity */}
        <Route path="mobile-money-transactions" element={<BusinessOwnerMobileMoneyPage />} />
        <Route path="mobile-money-transactions/:reference" element={<BusinessOwnerMobileMoneyDetailPage />} />
        <Route path="walk-in-transactions" element={<WalkInTransactionsPage />} />
        <Route path="walk-in-transactions/:reference" element={<WalkInDetailPage />} />
        <Route path="operations/walk-in" element={<Navigate to="/business-owner/walk-in-transactions" replace />} />

        {/* Agents Directory (Scoped to Business) */}
        <Route path="agents" element={<AgentsPage />} />
        <Route path="agents/:id" element={<AgentDetailPage />} />
        <Route path="people/agents" element={<Navigate to="/business-owner/agents" replace />} />
        <Route path="people/agents/:id" element={<AgentDetailPage />} />

        {/* Attendance & End-of-Day (Scoped to Business) */}
        <Route path="attendance-end-of-day" element={<AttendanceEndOfDayPage />} />
        <Route path="attendance-end-of-day/attendance/shift/:shiftId" element={<AttendanceDetailPage />} />
        <Route path="attendance-end-of-day/attendance/:agentId/:date" element={<AttendanceDetailPage />} />
        <Route path="attendance-end-of-day/attendance/:agentId" element={<AttendanceDetailPage />} />
        <Route path="attendance-end-of-day/end-of-day/:reference" element={<EndOfDayDetailPage />} />
        <Route
          path="attendance-end-of-day/declarations/:shiftId"
          element={<EndOfDayDeclarationDetailPage />}
        />
        <Route path="people/attendance" element={<AttendanceEndOfDayPage />} />
        <Route path="people/attendance/attendance/shift/:shiftId" element={<AttendanceDetailPage />} />
        <Route path="people/attendance/attendance/:agentId/:date" element={<AttendanceDetailPage />} />
        <Route path="people/attendance/attendance/:agentId" element={<AttendanceDetailPage />} />
        <Route path="people/attendance/end-of-day/:reference" element={<EndOfDayDetailPage />} />
        <Route
          path="people/attendance/declarations/:shiftId"
          element={<EndOfDayDeclarationDetailPage />}
        />

        {/* Business Profile (Scoped to Business) */}
        <Route path="people/business-profile" element={<BusinessProfilePage />} />
        <Route path="people/business-profile/edit" element={<EditBusinessProfilePage />} />
        <Route path="business-profile" element={<BusinessProfilePage />} />
        <Route path="business-profile/edit" element={<EditBusinessProfilePage />} />

        {/* Organization Management */}
        <Route path="organization/receiving-numbers" element={<OwnerBoothReceivingNumbersPage />} />
        <Route
          path="organization/receiving-numbers/register"
          element={<OwnerBoothReceivingRegisterPage />}
        />
        <Route
          path="organization/receiving-numbers/:storeId/:boothId/:vendorCode"
          element={<OwnerBoothReceivingNumbersPage />}
        />
        <Route path="organization/stores" element={<StoresBoothsPage />} />
        <Route path="organization/stores/:storeId" element={<StoresBoothsPage />} />
        <Route
          path="organization/stores/:storeId/booths/:boothId"
          element={<StoresBoothsPage />}
        />
        <Route path="organization/users" element={<UsersRolesPage />} />
        <Route path="organization/users/:staffId" element={<UsersRolesPage />} />
        <Route path="organization/balance-adjustments" element={<BalanceAdjustmentsPage />} />
        <Route
          path="balance-adjustments"
          element={<Navigate to="/business-owner/organization/balance-adjustments" replace />}
        />
        <Route path="organization/devices" element={<DeviceManagementPage />} />
        <Route path="organization/devices/:deviceId" element={<DeviceManagementPage />} />
        <Route path="organization/audit-trail" element={<Navigate to="/business-owner/dashboard" replace />} />
        <Route path="audit-trail" element={<Navigate to="/business-owner/dashboard" replace />} />

        {/* Global Wallet (Lusaka Central Express Agency Shared Wallet) */}
        <Route path="wallets/global-wallet" element={<GlobalWalletPage />} />
        <Route path="global-wallet" element={<GlobalWalletPage />} />
        <Route path="global-wallet/add-funds" element={<GlobalWalletAddFundsPage />} />
        <Route path="wallets/global-wallet/add-funds" element={<GlobalWalletAddFundsPage />} />
        <Route path="global-wallet/request-withdrawal" element={<GlobalWalletRequestWithdrawalPage />} />
        <Route path="wallets/global-wallet/request-withdrawal" element={<GlobalWalletRequestWithdrawalPage />} />
        {/* Legacy redirects */}
        <Route path="wallets/business-agent" element={<Navigate to="/business-owner/wallets/global-wallet" replace />} />
        <Route path="wallets/business-agent/:agentId" element={<Navigate to="/business-owner/wallets/global-wallet" replace />} />
        <Route path="business-agent-wallets" element={<Navigate to="/business-owner/wallets/global-wallet" replace />} />

        {/* Global Wallet Ledger */}
        <Route path="wallets/ledger" element={<WalletLedgerPage />} />
        <Route path="wallets/ledger/:ledgerEntryId" element={<LedgerEntryDetailPage />} />
        <Route path="ledger" element={<Navigate to="/business-owner/wallets/ledger" replace />} />

        {/* All Transactions (Scoped to Business) */}
        <Route path="transactions/all" element={<AllTransactionsPage />} />
        <Route path="transactions/all/:reference" element={<TransactionDetailPage />} />
        <Route path="transactions" element={<Navigate to="/business-owner/transactions/all" replace />} />
        <Route path="transactions/:reference" element={<TransactionDetailPage />} />

        {/* Charges & Revenue (Scoped to Business) */}
        <Route path="transactions/commissions" element={<ChargesCommissionsPage />} />
        <Route path="transactions/commissions/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="transactions/commissions/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="transactions/commissions/:recordId" element={<ChargeCommissionDetailPage />} />
        <Route path="transactions/charges-commissions" element={<ChargesCommissionsPage />} />
        <Route path="charges-commissions" element={<ChargesCommissionsPage />} />
        <Route path="charges-commissions/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="charges-commissions/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="charges-commissions/:recordId" element={<ChargeCommissionDetailPage />} />
        <Route path="transactions/charges-revenue" element={<ChargesCommissionsPage />} />
        <Route path="transactions/charges-revenue/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="transactions/charges-revenue/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="charges-revenue" element={<ChargesCommissionsPage />} />
        <Route path="charges-revenue/business/:businessId" element={<BusinessChargesRevenueDetailPage />} />
        <Route path="charges-revenue/agents/:agentId" element={<AgentRevenueDetailPage />} />
        <Route path="charges-revenue/:recordId" element={<ChargeCommissionDetailPage />} />
        <Route path="commissions" element={<Navigate to="/business-owner/transactions/commissions" replace />} />
        <Route path="charges" element={<Navigate to="/business-owner/transactions/commissions" replace />} />
        <Route path="revenue" element={<Navigate to="/business-owner/transactions/commissions" replace />} />

        {/* Notifications (Scoped to Business) */}
        <Route path="communication/notifications" element={<BusinessOwnerNotificationsPage />} />
        <Route path="notifications" element={<Navigate to="/business-owner/communication/notifications" replace />} />

        {/* Chat Report (Scoped strictly to Business Owner) */}
        <Route path="communication/chat-report" element={<ChatReportPage />} />
        <Route path="communication/chat-report/:chatReference" element={<ChatDetailPage />} />
        <Route path="chat-report" element={<Navigate to="/business-owner/communication/chat-report" replace />} />
        <Route path="chat-report/:chatReference" element={<ChatDetailPage />} />

        {/* Business Owner Scaffold Modules */}
        {businessOwnerScaffolds.map((item) => {
          const subPath = item.path.replace('/business-owner/', '');
          return (
            <React.Fragment key={item.id}>
              <Route
                path={subPath}
                element={<GenericPageScaffold title={item.label} />}
              />
            </React.Fragment>
          );
        })}
      </Route>

      {/* Backward Compatibility Legacy Redirects */}
      <Route
        path="/operations/live"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/operations/requests"
            defaultBusinessOwnerPath="/business-owner/operations/live"
          />
        }
      />
      <Route
        path="/live"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/operations/requests"
            defaultBusinessOwnerPath="/business-owner/operations/live"
          />
        }
      />
      <Route
        path="/operations/requests"
        element={<Navigate to="/super-admin/operations/requests" replace />}
      />
      <Route
        path="/customer-requests"
        element={<Navigate to="/super-admin/operations/requests" replace />}
      />
      <Route
        path="/wallets/customer-withdrawals"
        element={<Navigate to="/super-admin/wallets/customer-withdrawals" replace />}
      />
      <Route
        path="/wallets/customer-withdrawals/:reference"
        element={<Navigate to="/super-admin/wallets/customer-withdrawals" replace />}
      />
      <Route
        path="/operations/cash-float-requests"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/dashboard"
            defaultBusinessOwnerPath="/business-owner/operations/cash-float-requests"
          />
        }
      />
      <Route
        path="/cash-float-requests"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/dashboard"
            defaultBusinessOwnerPath="/business-owner/operations/cash-float-requests"
          />
        }
      />
      <Route
        path="/operations/matching"
        element={<Navigate to="/super-admin/dashboard" replace />}
      />
      <Route
        path="/matching"
        element={<Navigate to="/super-admin/dashboard" replace />}
      />
      <Route
        path="/attendance-end-of-day"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/dashboard"
            defaultBusinessOwnerPath="/business-owner/attendance-end-of-day"
          />
        }
      />
      <Route
        path="/attendance"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/dashboard"
            defaultBusinessOwnerPath="/business-owner/attendance-end-of-day"
          />
        }
      />
      <Route
        path="/people/attendance"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/dashboard"
            defaultBusinessOwnerPath="/business-owner/attendance-end-of-day"
          />
        }
      />
      <Route
        path="/operations/agent-to-agent-liquidity"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/operations/agent-to-agent-liquidity"
            defaultBusinessOwnerPath="/business-owner/operations/agent-to-agent-liquidity"
          />
        }
      />
      <Route
        path="/mobile-money-transactions"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/mobile-money-transactions"
            defaultBusinessOwnerPath="/business-owner/mobile-money-transactions"
          />
        }
      />
      <Route
        path="/mobile-money-transactions/:reference"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/mobile-money-transactions"
            defaultBusinessOwnerPath="/business-owner/mobile-money-transactions"
          />
        }
      />
      <Route
        path="/walk-in-transactions"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/walk-in-transactions"
            defaultBusinessOwnerPath="/business-owner/walk-in-transactions"
          />
        }
      />
      <Route
        path="/walk-in-transactions/:reference"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/walk-in-transactions"
            defaultBusinessOwnerPath="/business-owner/walk-in-transactions"
          />
        }
      />
      <Route
        path="/operations/walk-in"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/walk-in-transactions"
            defaultBusinessOwnerPath="/business-owner/walk-in-transactions"
          />
        }
      />
      <Route
        path="/agents"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/people/businesses"
            defaultBusinessOwnerPath="/business-owner/agents"
          />
        }
      />
      <Route
        path="/people/agents"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/people/businesses"
            defaultBusinessOwnerPath="/business-owner/agents"
          />
        }
      />
      <Route
        path="/transactions/all"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/transactions/all"
            defaultBusinessOwnerPath="/business-owner/transactions/all"
          />
        }
      />
      <Route
        path="/transactions"
        element={
          <LegacyRedirect
            defaultSuperAdminPath="/super-admin/transactions/all"
            defaultBusinessOwnerPath="/business-owner/transactions/all"
          />
        }
      />
      <Route
        path="/transactions/:transactionId"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<TransactionDetailPage />} />
      </Route>

      {/* Dedicated Agent Revenue Details Direct Route */}
      <Route
        path="/charges-revenue/agents/:agentId"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner', 'business_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AgentRevenueDetailPage />} />
      </Route>
      <Route
        path="/charges-commissions/agents/:agentId"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner', 'business_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AgentRevenueDetailPage />} />
      </Route>

      {/* TellerBud Admin Businesses Direct & Legacy Routes */}
      <Route
        path="/tellerbud-admin/businesses"
        element={<Navigate to="/super-admin/people/businesses" replace />}
      />
      <Route
        path="/tellerbud-admin/businesses/add"
        element={<Navigate to="/super-admin/people/businesses/add" replace />}
      />
      <Route
        path="/tellerbud-admin/businesses/:businessId"
        element={<TellerbudAdminBusinessIdRedirect />}
      />

      {/* Wallet Funding Direct & Legacy Routes */}
      <Route
        path="/wallet-funding"
        element={<Navigate to="/super-admin/wallets/add-funds" replace />}
      />
      <Route
        path="/wallet-funding/:fundingId"
        element={<WalletFundingLegacyRedirect />}
      />

      {/* Business Global Wallets Direct & Details Routes */}
      <Route
        path="/business-global-wallets"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<BusinessGlobalWalletsPage />} />
        <Route path=":walletId" element={<BusinessGlobalWalletDetailPage />} />
      </Route>

      {/* Wallet Ledger Direct & Details Routes */}
      <Route
        path="/wallet-ledger"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<WalletLedgerPage />} />
        <Route path=":ledgerEntryId" element={<LedgerEntryDetailPage />} />
      </Route>

      {/* API & Ledger Reconciliation Direct & Details Routes */}
      <Route
        path="/api-ledger-reconciliation"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ApiLedgerReconciliationPage />} />
        <Route path=":reconciliationId" element={<ApiLedgerReconciliationDetailPage />} />
      </Route>

      {/* Charges & Revenue Direct & Details Routes */}
      <Route
        path="/charges-commissions"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ChargesCommissionsPage />} />
        <Route path=":recordId" element={<ChargeCommissionDetailPage />} />
      </Route>
      <Route
        path="/charges-revenue"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ChargesCommissionsPage />} />
        <Route path=":recordId" element={<ChargeCommissionDetailPage />} />
      </Route>

      {/* Configuration Vendors Direct & Details Routes */}
      <Route
        path="/configuration/vendors"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<VendorsPage />} />
        <Route path=":vendorId" element={<VendorDetailsPage />} />
      </Route>

      {/* Dynamic /vendors/:vendorId route */}
      <Route
        path="/vendors/:vendorId"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<VendorDetailsPage />} />
      </Route>

      <Route path="/vendors" element={<Navigate to="/super-admin/configuration/vendors" replace />} />

      {/* Configuration Vendor Eligibility Direct Route */}
      <Route
        path="/configuration/vendor-eligibility"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<VendorEligibilityPage />} />
      </Route>

      <Route path="/vendor-eligibility" element={<Navigate to="/super-admin/configuration/vendor-eligibility" replace />} />

      {/* Configuration Service Modes Direct & Details Routes */}
      <Route
        path="/configuration/service-modes"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ServiceModesPage />} />
        <Route path=":serviceId" element={<ServiceModeDetailPage />} />
      </Route>

      {/* Direct /service-modes route */}
      <Route
        path="/service-modes"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/super-admin/configuration/service-modes" replace />} />
        <Route path=":serviceId" element={<ServiceModeDetailPage />} />
      </Route>

      {/* Direct /notifications and /notifications/:notificationId routes */}
      <Route
        path="/notifications"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<NotificationsPage />} />
        <Route path=":notificationId" element={<NotificationDetailsPage />} />
      </Route>

      {/* Direct /chat-report and /chat-report/:chatReference routes */}
      <Route
        path="/chat-report"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner']}>
            <Navigate to="/business-owner/communication/chat-report" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/chat-report/:chatReference"
        element={
          <ProtectedRoute allowedRoles={['super_admin', 'business_owner']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ChatDetailPage />} />
      </Route>

      {/* Direct /configuration/settings and /settings routes */}
      <Route
        path="/configuration/settings"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<SystemSettingsPage />} />
      </Route>
      <Route path="/settings" element={<Navigate to="/super-admin/configuration/settings" replace />} />

      <Route
        path="/configuration/provinces-cities"
        element={
          <ProtectedRoute allowedRoles={['super_admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ProvincesCitiesPage />} />
      </Route>
      <Route
        path="/provinces-cities"
        element={
          <Navigate to="/super-admin/configuration/provinces-cities" replace />
        }
      />

      {/* Executive tablet portal — Firebase tellerbudRole: executive only */}
      <Route
        path="/executive"
        element={<Navigate to="/executive/assignments" replace />}
      />
      <Route
        path="/executive/assignments"
        element={
          <ProtectedRoute allowedRoles={['executive']}>
            <ExecutiveAssignmentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/executive/assignments/:id/tablet"
        element={
          <ProtectedRoute allowedRoles={['executive']}>
            <TabletPhysicalOnboardingPage />
          </ProtectedRoute>
        }
      />

      {/* Catch-all Fallback */}
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BusinessOwnerDateProvider>
          <VendorProvider>
            <BrowserRouter>
              <ProductionSafetyGate>
                <AppRoutes />
              </ProductionSafetyGate>
            </BrowserRouter>
          </VendorProvider>
        </BusinessOwnerDateProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
