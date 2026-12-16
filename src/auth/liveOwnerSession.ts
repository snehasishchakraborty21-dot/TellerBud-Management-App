import type { AuthenticatedUser } from '../types/auth';

/**
 * Honest copy when a live Firebase Owner/Admin session tries a prototype-only
 * organization mutation that is not backed by a Firebase write.
 */
export const LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE =
  'This action is not available in a live Business Owner session. It only exists in the prototype demo and is not connected to Firebase.';

/**
 * Honest copy when a live Firebase Owner session tries mock Live Operations /
 * Customer Request reads. Assigned Cash Pickup uses Firebase Owner callables.
 */
export const LIVE_OWNER_MOCK_LIVE_OPS_BLOCKED_MESSAGE =
  'Mock Live Operations data is not available in a live Business Owner session. Use Assigned Cash Pickup, which is scoped to requests assigned to your business.';

type ActorAuth = Pick<AuthenticatedUser, 'role' | 'authSource'> | null | undefined;

/**
 * True for Owner-portal sessions authenticated via Firebase.
 * Local/demo Business Owner and Business Admin sessions remain false so
 * prototype organizationService workflows stay available there only.
 */
export function isLiveFirebaseOwnerPortalSession(user: ActorAuth): boolean {
  if (!user || user.authSource !== 'firebase') return false;
  return user.role === 'business_owner' || user.role === 'business_admin';
}

/**
 * True for live Firebase Business Owner sessions (not Business Admin).
 * Cash Pickup Owner reads are Owner-scoped.
 */
export function isLiveFirebaseBusinessOwnerSession(user: ActorAuth): boolean {
  return !!user && user.authSource === 'firebase' && user.role === 'business_owner';
}

/**
 * True for live Firebase Business Admin sessions (not Business Owner).
 * Owner-scoped roster/ops callables must not be reused for this role.
 */
export function isLiveFirebaseBusinessAdminSession(user: ActorAuth): boolean {
  return !!user && user.authSource === 'firebase' && user.role === 'business_admin';
}

/**
 * Service-layer hard stop: refuse in-memory organization mutators for live
 * Firebase Owner portal sessions. Returns null when the mutation may proceed
 * (demo/local sessions and non-Owner portal roles such as Super Admin).
 */
export function refuseLiveOwnerMockMutation(
  actor: ActorAuth
): { success: false; error: string } | null {
  if (!isLiveFirebaseOwnerPortalSession(actor)) return null;
  return { success: false, error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE };
}

/**
 * Honest copy when a live Firebase Business Admin tries mock Live Operations.
 * Live BA Assigned Cash Pickup uses listBusinessAdminCashPickupRequests /
 * getBusinessAdminCashPickupRequest. Owner/SA callables must not be reused.
 */
export const LIVE_BA_MOCK_LIVE_OPS_BLOCKED_MESSAGE =
  'Mock Live Operations data is not available in a live Business Admin session. Use Assigned Cash Pickup for scoped agent_assigned and completed Cash Pickup requests. Owner and Super Admin directories are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Live Operations / pickup request reads
 * for live Firebase Business Owners and Business Admins so they cannot fall
 * through to prototype data.
 */
export function refuseLiveOwnerMockLiveOpsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_LIVE_OPS_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_LIVE_OPS_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner tries mock Agents roster reads.
 * Live roster uses listBusinessOwnerAgents / getBusinessOwnerAgent.
 */
export const LIVE_OWNER_MOCK_AGENTS_BLOCKED_MESSAGE =
  'Mock Agents data is not available in a live Business Owner session. Use the Firebase Owner Agent roster for Agents on your Business.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Agents roster
 * reads. Live BA uses listBusinessAdminAgents / getBusinessAdminAgent.
 * Owner listBusinessOwnerAgents / getBusinessOwnerAgent are Owner-only
 * and must not be reused for BA.
 */
export const LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE =
  'Mock Agents data is not available in a live Business Admin session. Use the Firebase Business Admin Agent roster. Owner-scoped Agent reads are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Agents list/detail/summary for live
 * Firebase Business Owners (who use Owner roster callables) and Business
 * Admins (who use BA roster callables — do not fall through to prototype data).
 */
export function refuseLiveOwnerMockAgentsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_AGENTS_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner tries mock Attendance / EOD reads.
 * Live attendance uses listBusinessOwnerAgentWorkShifts /
 * getBusinessOwnerAgentWorkShift; financial EOD remains honestly unavailable.
 */
export const LIVE_OWNER_MOCK_ATTENDANCE_BLOCKED_MESSAGE =
  'Mock Attendance and End-of-Day data is not available in a live Business Owner session. Use Agent-recorded Attendance shifts for your Business. Financial End-of-Day cash declarations and reconciliation are not available in the live portal.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Attendance / EOD.
 * Live BA Attendance uses listBusinessAdminAgentWorkShifts /
 * getBusinessAdminAgentWorkShift. Owner work-shift callables are Owner-only
 * and must not be reused for BA. Financial End-of-Day remains unavailable.
 */
export const LIVE_BA_MOCK_ATTENDANCE_BLOCKED_MESSAGE =
  'Mock Attendance and End-of-Day data is not available in a live Business Admin session. Use the Firebase Business Admin Attendance shifts. Owner-scoped work-shift reads are not used as a substitute. Cash End-of-Day reconciliation is not available for this portal.';

/**
 * Service-layer hard stop: refuse mock Attendance / EOD list/get/summary for
 * live Firebase Business Owners (who use Owner work-shift callables) and
 * Business Admins (who use BA work-shift callables — do not fall through to
 * prototype data; EOD stays mock-blocked).
 */
export function refuseLiveOwnerMockAttendanceRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_ATTENDANCE_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_ATTENDANCE_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner tries mock Cash/Float request reads.
 * Live review uses list/getBusinessOwnerCashFloatRequest and Owner
 * approve/reject/fulfilment callables.
 */
export const LIVE_OWNER_MOCK_CASH_FLOAT_BLOCKED_MESSAGE =
  'Mock Cash / Float request data is not available in a live Business Owner session. Use the Firebase Owner Cash / Float request list and detail for requests assigned to your Business.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Cash/Float reads.
 * Live BA uses listBusinessAdminCashFloatRequests /
 * getBusinessAdminCashFloatRequest. Owner approve/reject/fulfilment callables
 * are Owner-only and must not be reused.
 */
export const LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE =
  'Mock Cash / Float request data is not available in a live Business Admin session. Use Cash / Float Requests for scoped monitoring. Owner approve, reject, and Report Fulfilment directories are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Cash/Float list/get/summary for live
 * Firebase Business Owners (who use Owner callables) and Business Admins
 * (who use BA list/get monitoring callables only).
 */
export function refuseLiveOwnerMockCashFloatRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_CASH_FLOAT_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Business Admin tries mock organization
 * directory reads (users, staff, stores, booths, assignments, devices, audit).
 * Live BA uses list/getBusinessAdminStaff, list/getBusinessAdminStores,
 * list/getBusinessAdminBooths, and list/getBusinessAdminDevices. Owner
 * directory callables must not be reused.
 */
export const LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE =
  'Mock Users, Stores, Booths, and Devices directory data is not available in a live Business Admin session. Use the Firebase Business Admin Staff Directory, Stores & Booths, and Device Management reads. Owner-scoped staff, store, booth, and device reads are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock organization-directory reads for live
 * Firebase Business Admins. Live BA pages use BA callables — never fall
 * through to prototype org rows. Live Owner Staff Assignments uses
 * listBusinessStaff and does not read mock getUsers. Local demo pages still do.
 */
export function refuseLiveBaMockOrganizationDirectoryRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseBusinessAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
  };
}

/**
 * Mock / Owner-only portal paths that must not appear as actionable live
 * alerts for Firebase Business Admin (dashboard attention, notifications).
 * Completed Transactions (`/transactions/all`) stay actionable; commissions
 * remain blocked via `/transactions/commissions`.
 */
export const LIVE_BA_UNAVAILABLE_ACTION_URL_PREFIXES = [
  '/business-owner/attendance-end-of-day/end-of-day',
  '/business-owner/people/attendance/end-of-day',
  '/business-owner/organization/balance-adjustments',
  '/business-owner/business-profile/edit',
  '/business-owner/people/business-profile/edit',
  '/business-owner/wallets',
  '/business-owner/global-wallet',
  '/business-owner/transactions/commissions',
  '/business-owner/charges-commissions',
  '/business-owner/charges-revenue',
  '/business-owner/mobile-money-transactions',
  '/business-owner/operations/walk-in',
  '/business-owner/communication/chat-report',
  '/business-owner/wallets',
] as const;

/**
 * True when a notification or dashboard action URL targets a live-BA
 * unavailable destination (Users, Stores, Devices, EOD detail/tab, Live Ops,
 * Liquidity, Owner-only Cash/Float, wallets, commissions, profile).
 * Live Attendance list URLs stay actionable; End-of-Day tab/detail stay blocked.
 */
export function isLiveBaUnavailableActionUrl(
  url: string | null | undefined
): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  const [pathPart, queryPart = ''] = trimmed.split('?');
  const path = pathPart.split('#')[0];
  if (!path) return false;

  const attendanceListPaths = new Set([
    '/business-owner/attendance-end-of-day',
    '/business-owner/people/attendance',
  ]);
  if (attendanceListPaths.has(path)) {
    const params = new URLSearchParams(queryPart.split('#')[0]);
    const tab = (params.get('tab') || '').toLowerCase();
    return tab === 'eod' || tab === 'end-of-day';
  }

  return LIVE_BA_UNAVAILABLE_ACTION_URL_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

/**
 * Strip action URLs that would deep-link live BA into mock/Owner-only routes.
 * Returns null so the notice is not shown as an actionable live alert.
 */
export function sanitizeLiveBaNotificationActionUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;
  if (isLiveBaUnavailableActionUrl(url)) return null;
  return url;
}

/**
 * Honest copy when a live Firebase Owner tries mock Chat Report reads/exports.
 * Live directory uses listBusinessOwnerCashPickupConversations (metadata only).
 */
export const LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE =
  'Mock Chat Report data is not available in a live Business Owner session. Use Cash Pickup Conversations, which lists saved conversation metadata only.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Chat Report reads.
 * Owner Cash Pickup Conversations are Owner-only.
 */
export const LIVE_BA_MOCK_CHAT_REPORT_BLOCKED_MESSAGE =
  'Mock Chat Report data is not available in a live Business Admin session. There is no Firebase Business Admin chat-report callable for this portal. Owner Cash Pickup Conversations are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Chat Report list/detail/export for live
 * Firebase Business Owners and Business Admins.
 */
export function refuseLiveOwnerMockChatReportRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_CHAT_REPORT_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Business Admin tries mock notifications /
 * header-bell reads. Live BA uses listBusinessAdminNotifications; Owner
 * listBusinessOwnerNotifications and mock SA/BO rows are not substitutes.
 */
export const LIVE_BA_MOCK_NOTIFICATIONS_BLOCKED_MESSAGE =
  'Mock Notifications are not available in a live Business Admin session. Use the Business Admin notifications inbox. Owner notification reads and Super Admin mock rows are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Business Admin notification inbox /
 * header-bell reads and mark-read mutations so live BA cannot fall through to
 * prototype or Super Admin mock rows (live BA has its own callables).
 */
export function refuseLiveBaMockNotificationsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseBusinessAdminSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_BA_MOCK_NOTIFICATIONS_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Owner tries mock Walk-In reads.
 * Live directory uses listBusinessOwnerWalkInRecords / getBusinessOwnerWalkInRecord.
 */
export const LIVE_OWNER_MOCK_WALK_IN_BLOCKED_MESSAGE =
  'Mock Walk-In data is not available in a live Business Owner session. Use Agent-Reported Walk-In Activity, which is scoped to records for your Business.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Walk-In reads.
 * Live BA Walk-In uses listBusinessAdminWalkInRecords /
 * getBusinessAdminWalkInRecord. Owner/SA Walk-In callables must not be reused.
 */
export const LIVE_BA_MOCK_WALK_IN_BLOCKED_MESSAGE =
  'Mock Walk-In data is not available in a live Business Admin session. Use the Firebase Business Admin Agent-Reported Walk-In Activity. Owner-scoped and Super Admin Walk-In reads are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Walk-In list/detail for live Firebase
 * Business Owners (Owner callables) and Business Admins (BA callables —
 * never fall through to prototype Walk-In rows).
 */
export function refuseLiveOwnerMockWalkInRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_WALK_IN_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_WALK_IN_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner tries mock Mobile Money reads that
 * mix Pickup / Liquidity / fee pipelines Walk-In Owner APIs do not support.
 */
export const LIVE_OWNER_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE =
  'Mock Mobile Money data is not available in a live Business Owner session. Pickup, Liquidity Transfer, fees, and provider confirmation are not covered by Agent-Reported Walk-In Activity.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Mobile Money reads.
 * Owner Walk-In and completed-transaction callables are Owner-only.
 */
export const LIVE_BA_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE =
  'Mock Mobile Money data is not available in a live Business Admin session. There is no Firebase Business Admin Mobile Money or transaction history callable for this portal. Owner Walk-In and completed-transaction reads are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Mobile Money list/KPI/detail for live
 * Firebase Business Owners and Business Admins so they cannot fall through to
 * fabricated MM rows.
 */
export function refuseLiveOwnerMockMobileMoneyRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return { blocked: true, error: LIVE_OWNER_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return { blocked: true, error: LIVE_BA_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner tries mock All Transactions /
 * Charges & Revenue reads. Live completed Cash Pickup uses
 * listBusinessOwnerCashPickupTransactions / getBusinessOwnerCashPickupTransaction.
 */
export const LIVE_OWNER_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE =
  'Mock All Transactions and Charges & Revenue data are not available in a live Business Owner session. Use Completed Cash Pickup for scoped completed Cash Pickup transactions only.';

/**
 * Honest copy when a live Firebase Business Admin tries mock All Transactions.
 * Live BA uses list/getBusinessAdminCashPickupTransactions,
 * list/getBusinessAdminCompletedPeerCashFloat, and
 * list/getBusinessAdminCompletedCashFloatTransactions. Owner/SA callables
 * must not be reused as a substitute.
 */
export const LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE =
  'Mock All Transactions data is not available in a live Business Admin session. Use Completed Cash Pickup, Completed Agent Liquidity, and Completed Owner Cash/Float for scoped completed transactions. Owner and Super Admin directories are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock All Transactions / business-transaction
 * reads for live Firebase Business Owners and Business Admins so they cannot
 * fall through to prototype rows.
 */
export function refuseLiveOwnerMockAllTransactionsRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return {
      blocked: true,
      error: LIVE_OWNER_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
    };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return {
      blocked: true,
      error: LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
    };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner/Admin portal session tries mock
 * Charges & Revenue list/detail/export. Completed Cash Pickup may show saved
 * reservationFee / agentVisibleShare as request facts — not a commission ledger.
 */
export const LIVE_OWNER_MOCK_CHARGES_BLOCKED_MESSAGE =
  'Mock Charges & Revenue data is not available in a live Business Owner session. There is no authoritative Firebase charges, commissions, or settlement read contract. Use Completed Cash Pickup for completed request facts only; saved reservationFee and agentVisibleShare are not paid earnings.';

/**
 * Service-layer hard stop: refuse mock Charges & Revenue list/detail for live
 * Firebase Owner portal sessions (Owner and Business Admin) so deep links and
 * direct service calls cannot fall through to prototype financial rows.
 */
export function refuseLiveOwnerMockChargesRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseOwnerPortalSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_OWNER_MOCK_CHARGES_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Owner tries mock Agent-to-Agent Liquidity
 * pipeline reads. Live completed peer uses list/getBusinessOwnerCompletedPeerCashFloat.
 */
export const LIVE_OWNER_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE =
  'Mock Agent-to-Agent Liquidity data is not available in a live Business Owner session. Use Completed Agent Liquidity for requester-business completed peer Cash/Float only.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Agent Liquidity.
 * Live BA uses list/getBusinessAdminPeerCashFloatRequests for monitoring.
 * Owner completed-peer and Super Admin/Agent callables must not be reused.
 */
export const LIVE_BA_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE =
  'Mock Agent-to-Agent Liquidity data is not available in a live Business Admin session. Use Agent-to-Agent Liquidity monitoring (listBusinessAdminPeerCashFloatRequests / getBusinessAdminPeerCashFloatRequest). Owner, Super Admin, and Agent peer callables are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Agent Liquidity list/detail for live
 * Firebase Business Owners and Business Admins so they cannot fall through to
 * prototype pipeline rows.
 */
export function refuseLiveOwnerMockAgentLiquidityRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return {
      blocked: true,
      error: LIVE_OWNER_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
    };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return {
      blocked: true,
      error: LIVE_BA_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
    };
  }
  return null;
}

/**
 * Honest copy when a live Firebase Owner portal session tries mock Balance
 * Adjustment list/detail/summary/export reads. Create remains blocked by
 * refuseLiveOwnerMockMutation (Step 18R); this gate stops demo ledger history
 * from appearing as live financial history.
 */
export const LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE =
  'Mock Balance Adjustments data is not available in a live Business Owner session. There is no authoritative Firebase staff balance-adjustment ledger, summary, or export read for this portal. Create/edit actions stay blocked until a live backend callable exists; Credit Customer Wallet and Super Admin Shared Wallet Summary are separate flows.';

/**
 * Service-layer hard stop: refuse mock Balance Adjustment list/get/summary
 * reads (including localStorage-backed prototype rows) for live Firebase Owner
 * portal sessions (Business Owner and Business Admin).
 */
export function refuseLiveOwnerMockBalanceAdjustmentRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseOwnerPortalSession(actor)) return null;
  return {
    blocked: true,
    error: LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Owner tries mock Business Profile get/update.
 * Live Owner uses getBusinessOwnerBusinessProfile / updateBusinessOwnerBusinessProfile.
 * Distinct from Super Admin getAdminBusiness and BA getBusinessAdminBusinessProfile.
 */
export const LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE =
  'Mock Business Profile data is not available in a live Business Owner session. Use Business Profile (getBusinessOwnerBusinessProfile / updateBusinessOwnerBusinessProfile). Super Admin Business Details and onboarding package reads are separate directory/onboarding flows and are not used as a substitute profile.';

/**
 * Honest copy when a live Firebase Business Admin tries mock Business Profile.
 * Live BA uses getBusinessAdminBusinessProfile (read-only).
 */
export const LIVE_BA_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE =
  'Mock Business Profile data is not available in a live Business Admin session. Use Business Profile (getBusinessAdminBusinessProfile). Owner profile services and Super Admin Business Details are not used as a substitute.';

/**
 * Service-layer hard stop: refuse mock Business Profile get (and any direct
 * demo-profile read) for live Firebase Owner portal sessions (Owner and
 * Business Admin). Never fall through to BIZ-LUS-001.
 */
export function refuseLiveOwnerMockBusinessProfileRead(
  actor: ActorAuth
): { blocked: true; error: string } | null {
  if (isLiveFirebaseBusinessOwnerSession(actor)) {
    return {
      blocked: true,
      error: LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
    };
  }
  if (isLiveFirebaseBusinessAdminSession(actor)) {
    return {
      blocked: true,
      error: LIVE_BA_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
    };
  }
  return null;
}
