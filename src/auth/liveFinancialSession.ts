import type { AuthSource, AuthenticatedUser } from '../types/auth';

/**
 * Honest copy when a Firebase-authenticated Management session tries a
 * prototype-only payment/wallet/withdrawal mutation with no live backend write.
 */
export const LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE =
  'Not available in the live portal. This prototype action only exists in local demo sessions and is not connected to Firebase.';

type SessionAuth = { authSource?: AuthSource } | null | undefined;

/**
 * True when the Management session originated from Firebase Auth
 * (Super Admin, Executive, or live Business Owner).
 */
export function isLiveFirebaseSession(
  user: Pick<AuthenticatedUser, 'authSource'> | SessionAuth
): boolean {
  return !!user && user.authSource === 'firebase';
}

/**
 * Service-layer hard stop for mock/in-memory financial mutators.
 * Returns null when the mutation may proceed (local/demo sessions, or no Firebase authSource).
 * Never use this around walletCreditService or other Firebase callables.
 */
export function refuseLiveFirebaseMockFinancialMutation(
  session: SessionAuth
): { success: false; error: string } | null {
  if (!isLiveFirebaseSession(session)) return null;
  return { success: false, error: LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE };
}

/**
 * Honest copy when a live Firebase Management session tries mock Customer
 * Withdrawal list/detail/KPI/export reads. Distinct from live Customer Wallet
 * Credit lookup/credit (walletCreditService), which is not a payout flow.
 */
export const LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE =
  'Mock Customer Withdrawals data is not available in a live Management session. There is no authoritative Firebase withdrawal list or get callable wired for this portal. Customer Wallet Credit remains a separate live credit flow and is not a withdrawal payout.';

/**
 * Service-layer hard stop for mock Customer Withdrawal reads (list, detail,
 * wallet position, status summary, and derived pending counts).
 */
export function refuseLiveFirebaseMockWithdrawalRead(
  session: SessionAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSession(session)) return null;
  return {
    blocked: true,
    error: LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Management session tries mock Customer
 * Wallet directory / ledger / history reads. Distinct from live
 * lookupCustomerForWalletCredit / creditCustomerWallet (walletCreditService).
 */
export const LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE =
  'Mock Customer Wallets data is not available in a live Management session. There is no authoritative Firebase customer-wallet directory, balance, or ledger read for this portal. Use Credit Customer Wallet for live phone lookup and credit; only facts returned by those callables are shown.';

/**
 * Service-layer hard stop for mock Customer Wallet list/detail/ledger reads
 * (including localStorage-backed prototype state).
 */
export function refuseLiveFirebaseMockCustomerWalletRead(
  session: SessionAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSession(session)) return null;
  return {
    blocked: true,
    error: LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Management session tries mock Business
 * Global Wallet / Owner Global Wallet / funding / ledger reads. Distinct from
 * Super Admin getAdminBusinessWalletSummary on Business Details (authorized
 * business scope only) and from Credit Customer Wallet.
 */
export const LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE =
  'Mock Business and Global Wallet data is not available in a live Management session. There is no authoritative Firebase business-wallet directory, funding list, withdrawal history, or ledger read for these pages. Super Admin Shared Wallet Summary on Business Details continues to use getAdminBusinessWalletSummary for the selected business only; do not infer Owner wallet scope from a URL. Credit Customer Wallet remains a separate live credit flow.';

/**
 * Service-layer hard stop for mock Business / Global Wallet list, detail,
 * funding, withdrawal-history, and ledger reads (including in-memory
 * prototype state). Never wrap getAdminBusinessWalletSummary or
 * walletCreditService with this gate.
 */
export function refuseLiveFirebaseMockBusinessWalletRead(
  session: SessionAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSession(session)) return null;
  return {
    blocked: true,
    error: LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Management session tries mock API & Ledger
 * Reconciliation reads/actions. Distinct from Super Admin
 * getAdminBusinessWalletSummary on Business Details (wallet balances are not a
 * reconciled ledger).
 */
export const LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE =
  'Mock API & Ledger Reconciliation data is not available in a live Management session. There is no authoritative Firebase reconciliation list, match, variance, or provider-callback read for this portal. Super Admin Shared Wallet Summary on Business Details remains getAdminBusinessWalletSummary only and is not a reconciled ledger.';

/**
 * Service-layer hard stop for mock reconciliation records, callbacks,
 * connections, exports, and prototype retry/refresh actions.
 */
export function refuseLiveFirebaseMockReconciliationRead(
  session: SessionAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSession(session)) return null;
  return {
    blocked: true,
    error: LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE,
  };
}

/**
 * Honest copy when a live Firebase Management session tries mock Agent
 * operational history (liquidity, Walk-In, Cash Pickup, fees, earnings,
 * wallet positions, derived counts). Distinct from live Owner Agent roster
 * (list/getBusinessOwnerAgent) and Super Admin completed-transaction tabs.
 */
export const LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE =
  'Mock Agent operational history is not available in a live Management session. There is no scoped Agent-history Firebase contract for liquidity requests, Walk-In records, Cash Pickup activity, fees, earnings, wallet positions, or derived history counts on Agent profiles. Use the live Owner Agent roster for placement facts, and Completed Transactions for authorized completed Cash Pickup / peer / Owner Cash-Float reads where available. Do not infer an Agent’s historical work from current business or booth placement.';

/**
 * Service-layer hard stop for mock Agent profile/history aggregators
 * (agentHistoryUtils and any direct demo-history callers). Must not return an
 * empty activity list that UIs can describe as “no activity”.
 */
export function refuseLiveFirebaseMockAgentHistoryRead(
  session: SessionAuth
): { blocked: true; error: string } | null {
  if (!isLiveFirebaseSession(session)) return null;
  return {
    blocked: true,
    error: LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE,
  };
}
