/**
 * Business Admin dashboard summary DTO
 * (getBusinessAdminDashboardSummary in us-central1).
 *
 * Every operational metric is a DashboardCount. Show the number only when
 * state === 'complete' (zero is valid). When unavailable, show the reason —
 * never coerce to 0 or a partially computed figure.
 */

export const BA_DASHBOARD_BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;

export const DASHBOARD_COUNT_STATES = ['complete', 'unavailable'] as const;

export type DashboardCountState = (typeof DASHBOARD_COUNT_STATES)[number];

export interface DashboardCount {
  state: DashboardCountState;
  /**
   * Present only when state is complete. Zero is a real complete count.
   * Null / ignored when unavailable — never render as 0.
   */
  count: number | null;
  /** Server reason when unavailable; display as returned. */
  reason: string | null;
}

/**
 * Dashboard card keys after mapping getBusinessAdminDashboardSummary.
 * registeredAgentCount is staff registered for the Business — never “Online Agents”.
 */
export const BA_DASHBOARD_COUNT_KEYS = [
  'registeredAgentCount',
  'openAttendanceShifts',
  'assignedCashPickup',
  'cashFloatPendingReview',
  'cashFloatAwaitingAgentReceipt',
  'peerLiquiditySearching',
  'peerLiquidityMatched',
  'peerLiquidityInProgress',
] as const;

/** Backend field names returned by getBusinessAdminDashboardSummary. */
export const BA_DASHBOARD_BACKEND_COUNT_FIELDS = [
  'registeredAgentCount',
  'openWorkShiftCount',
  'assignedCashPickupAgentAssignedCount',
  'ownerCashFloatPendingReviewCount',
  'ownerCashFloatOwnerFulfilledCount',
  'peerCashFloatSearchingCount',
  'peerCashFloatMatchedCount',
  'peerCashFloatInProgressCount',
] as const;

export type BusinessAdminDashboardCountKey =
  (typeof BA_DASHBOARD_COUNT_KEYS)[number];

export interface BusinessAdminDashboardSummary {
  /** Not returned by the summary callable. Identity comes from the confirmed session. */
  businessId: string;
  businessName: string | null;
  accountStatus: string | null;
  /** Registered Agent staff count — not online/active Agents. */
  registeredAgentCount: DashboardCount;
  /** Open Agent work shifts (attendance), not presence/online. */
  openAttendanceShifts: DashboardCount;
  /** agent_assigned Cash Pickup requests for this business. */
  assignedCashPickup: DashboardCount;
  /** Owner Cash/Float pending review. */
  cashFloatPendingReview: DashboardCount;
  /** owner_fulfilled — fulfilment reported, awaiting Agent receipt. */
  cashFloatAwaitingAgentReceipt: DashboardCount;
  /** Peer liquidity searching (from this business). */
  peerLiquiditySearching: DashboardCount;
  /** Peer liquidity matched. */
  peerLiquidityMatched: DashboardCount;
  /** Peer liquidity in progress. */
  peerLiquidityInProgress: DashboardCount;
}

export interface GetBusinessAdminDashboardSummaryResponse {
  summary: BusinessAdminDashboardSummary;
}

export type BusinessAdminDashboardSummaryErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminDashboardSummaryError {
  kind: BusinessAdminDashboardSummaryErrorKind;
  message: string;
  code?: string;
}
