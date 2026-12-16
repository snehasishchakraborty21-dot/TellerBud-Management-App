import type { AuthenticatedUser } from '../types/auth';

/**
 * Honest copy when a live Firebase Super Admin session tries prototype
 * Customer Requests / Live Ops mock reads that are not Firebase-backed.
 */
export const LIVE_SUPER_ADMIN_MOCK_CUSTOMER_REQUESTS_BLOCKED_MESSAGE =
  'Mock Customer Requests data is not available in a live Super Admin session. Use Cash Pickup Requests, which lists platform Cash Pickup records from Firebase.';

type ActorAuth = Pick<AuthenticatedUser, 'role' | 'authSource'> | null | undefined;

/** True for Super Admin sessions authenticated via Firebase. */
export function isLiveFirebaseSuperAdminSession(user: ActorAuth): boolean {
  return !!user && user.authSource === 'firebase' && user.role === 'super_admin';
}

/**
 * Honest copy when a live Firebase Super Admin tries the local website
 * registration modal. Live applications stay on listBusinessOnboardingApplications
 * and getBusinessOnboardingApplication. This screen does not submit them.
 */
export const LIVE_SUPER_ADMIN_LOCAL_ONBOARDING_SUBMIT_BLOCKED_MESSAGE =
  'Live Super Admin sessions cannot submit a local registration. Applications must arrive through the supported onboarding flow.';

/**
 * Service-layer hard stop: refuse mock Customer Requests / pickup list reads
 * for live Firebase Super Admins so they cannot fall through to prototype data.
 */
export function refuseLiveSuperAdminMockCustomerRequestsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_CUSTOMER_REQUESTS_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Walk-In reads.
 * Live directory uses listAdminWalkInRecords / getAdminWalkInRecord.
 */
export const LIVE_SUPER_ADMIN_MOCK_WALK_IN_BLOCKED_MESSAGE =
  'Mock Walk-In data is not available in a live Super Admin session. Use Agent-Reported Walk-In Activity with an explicitly selected Business from the live directory.';

export function refuseLiveSuperAdminMockWalkInRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_WALK_IN_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Mobile Money that
 * mixes Pickup / Liquidity / fee pipelines Walk-In Admin APIs do not support.
 */
export const LIVE_SUPER_ADMIN_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE =
  'Mock Mobile Money data is not available in a live Super Admin session. Pickup, Liquidity Transfer, fees, and provider confirmation are not covered by Agent-Reported Walk-In Activity.';

export function refuseLiveSuperAdminMockMobileMoneyRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock All Transactions.
 * Live directory uses listAdminCompletedCashPickupTransactions /
 * getAdminCompletedCashPickupTransaction,
 * listAdminCompletedPeerCashFloatTransactions /
 * getAdminCompletedPeerCashFloatTransaction, and
 * listAdminCompletedCashFloatTransactions /
 * getAdminCompletedCashFloatTransaction with an explicit businessId.
 */
export const LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE =
  'Mock All Transactions data is not available in a live Super Admin session. Use Completed Cash Pickup, Completed Agent Liquidity, or Completed Owner Cash/Float with an explicitly selected Business from the live directory.';

export function refuseLiveSuperAdminMockAllTransactionsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Charges & Revenue /
 * commissions ledger reads. Completed Cash Pickup may show saved request
 * reservationFee / agentVisibleShare as request facts — not a commission ledger.
 */
export const LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE =
  'Mock Charges & Revenue data is not available in a live Super Admin session. There is no authoritative Firebase charges, commissions, or settlement read contract. Use Completed Cash Pickup for completed request facts only; saved reservationFee and agentVisibleShare are not paid earnings.';

/**
 * Service-layer hard stop: refuse mock Charges & Commissions list/detail/
 * KPI/export sources for live Firebase Super Admins.
 */
export function refuseLiveSuperAdminMockChargesRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock People → Customers
 * directory reads (list, detail, tabs, search, export). Distinct from live
 * lookupCustomerForWalletCredit / creditCustomerWallet — those callables must
 * not populate this directory.
 */
export const LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE =
  'Mock Customer directory data is not available in a live Super Admin session. Use the live Customers views backed by listAdminCustomers / getAdminCustomer. Credit Customer Wallet remains a separate live phone lookup and credit flow and must not be used to populate this directory.';

/**
 * Service-layer hard stop: refuse mock Customer directory list/get/search/
 * summary/export/profile reads for live Firebase Super Admins.
 * Never wrap walletCreditService with this gate.
 */
export function refuseLiveSuperAdminMockCustomersRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Agent-to-Agent
 * Liquidity operations (searching / matched / in-progress pipeline). There is
 * no Super Admin callable for in-progress peer requests or offers. Completed
 * peer Cash/Float history uses listAdminCompletedPeerCashFloatTransactions /
 * getAdminCompletedPeerCashFloatTransaction under Completed Transactions.
 */
export const LIVE_SUPER_ADMIN_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE =
  'Mock Agent-to-Agent Liquidity operations are not available in a live Super Admin session. There is no Firebase Super Admin read for in-progress peer requests or offers. Use Completed Transactions → Completed Agent Liquidity for completed peer Cash/Float history with an explicitly selected Business.';

/**
 * Service-layer hard stop: refuse mock Agent Liquidity operations list/detail/
 * summary/attention counts for live Firebase Super Admins.
 */
export function refuseLiveSuperAdminMockAgentLiquidityRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Vendors /
 * Vendor Eligibility configuration. No Super Admin vendor callable exists.
 */
export const LIVE_SUPER_ADMIN_MOCK_VENDORS_BLOCKED_MESSAGE =
  'Mock Vendors and Vendor Eligibility configuration are not available in a live Super Admin session. Use the live Vendors and Vendor Eligibility views backed by listAdminVendors / getAdminVendor / getAdminVendorEligibility. Prototype Create/Edit/Activate/Archive and eligibility matrix writes remain blocked.';

export function refuseLiveSuperAdminMockVendorsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_VENDORS_BLOCKED_MESSAGE,
  };
}

export function refuseLiveSuperAdminMockVendorsWrite(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  return refuseLiveSuperAdminMockVendorsRead(actor);
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Service Modes.
 */
export const LIVE_SUPER_ADMIN_MOCK_SERVICE_MODES_BLOCKED_MESSAGE =
  'Mock Service Modes configuration is not available in a live Super Admin session. Use the live Service Modes views backed by listAdminServiceModes / getAdminServiceMode. Prototype Active/Inactive toggles, fee editors, eligible-provider counts, change logs, and TB-SVC exports remain blocked.';

export function refuseLiveSuperAdminMockServiceModesRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_SERVICE_MODES_BLOCKED_MESSAGE,
  };
}

export function refuseLiveSuperAdminMockServiceModesWrite(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  return refuseLiveSuperAdminMockServiceModesRead(actor);
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Revenue Split Settings.
 */
export const LIVE_SUPER_ADMIN_MOCK_REVENUE_SPLIT_BLOCKED_MESSAGE =
  'Mock Revenue Split Settings are not available in a live Super Admin session. Use the live Cash Pickup Fee Configuration view backed by getAdminRevenueSplitSettings. Prototype percentage controls, Apply/Schedule/Cancel, version history, payout charts, and CSV exports remain blocked.';

export function refuseLiveSuperAdminMockRevenueSplitRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_REVENUE_SPLIT_BLOCKED_MESSAGE,
  };
}

export function refuseLiveSuperAdminMockRevenueSplitWrite(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  return refuseLiveSuperAdminMockRevenueSplitRead(actor);
}

/**
 * Honest copy when a live Firebase Super Admin tries mock Configuration →
 * Notifications (tellerBudNotificationService localStorage store). Distinct
 * from Owner/BA communication notification callables.
 */
export const LIVE_SUPER_ADMIN_MOCK_NOTIFICATIONS_CONFIG_BLOCKED_MESSAGE =
  'Mock Configuration Notifications are not available in a live Super Admin session. There is no Firebase Super Admin callable for the Configuration → Notifications inbox, mark-read, or resolution flows.';

export function refuseLiveSuperAdminMockNotificationsConfigRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_NOTIFICATIONS_CONFIG_BLOCKED_MESSAGE,
  };
}

export function refuseLiveSuperAdminMockNotificationsConfigWrite(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  return refuseLiveSuperAdminMockNotificationsConfigRead(actor);
}

/**
 * Honest copy when a live Firebase Super Admin tries mock System Settings.
 */
export const LIVE_SUPER_ADMIN_MOCK_SYSTEM_SETTINGS_BLOCKED_MESSAGE =
  'Mock System Settings are not available in a live Super Admin session. There is no Firebase Super Admin callable for platform settings, security controls, or settings change history.';

export function refuseLiveSuperAdminMockSystemSettingsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_SYSTEM_SETTINGS_BLOCKED_MESSAGE,
  };
}

export function refuseLiveSuperAdminMockSystemSettingsWrite(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  return refuseLiveSuperAdminMockSystemSettingsRead(actor);
}

/**
 * Honest copy when a live Firebase Super Admin tries organizationService mock
 * device allocation (localStorage). Live Device Allocation uses
 * listGlobalDevices / allocateGlobalDevicesToBusiness and related callables.
 */
export const LIVE_SUPER_ADMIN_MOCK_ORG_DEVICES_BLOCKED_MESSAGE =
  'Mock organization device allocation data is not available in a live Super Admin session. Use Configuration → Device Allocation backed by listGlobalDevices and related Super Admin device callables.';

export function refuseLiveSuperAdminMockOrgDevicesRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSuperAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_SUPER_ADMIN_MOCK_ORG_DEVICES_BLOCKED_MESSAGE,
  };
}

export function refuseLiveSuperAdminMockOrgDevicesWrite(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  return refuseLiveSuperAdminMockOrgDevicesRead(actor);
}
