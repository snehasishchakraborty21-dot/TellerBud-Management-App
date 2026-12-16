/**
 * Super Admin dashboard summary DTOs
 * (getAdminDashboardSummary — Steps 23B / 23C).
 *
 * Exact aggregation counts only. Unavailable metrics never encode as zero.
 * cashPickupAssignedRequiringAttentionCount and registeredAgentsPlatformCount
 * are intentionally unavailable on the server.
 */

export const ADMIN_DASHBOARD_METRIC_STATES = ['complete', 'unavailable'] as const;

export type AdminDashboardMetricState =
  (typeof ADMIN_DASHBOARD_METRIC_STATES)[number];

/**
 * Complete exact count with definition, or unavailable with reason.
 * Never encode unavailable as zero.
 */
export type AdminDashboardMetric =
  | { state: 'complete'; count: number; definition: string }
  | { state: 'unavailable'; reason: string };

export const ADMIN_DASHBOARD_SUMMARY_KEYS = [
  'businessesActiveCount',
  'businessesSuspendedCount',
  'customersRegistrationIncompleteCount',
  'customersRegistrationActiveCount',
  'cashPickupAwaitingAgentCount',
  'cashPickupAgentAssignedCount',
  'cashPickupCompletedCount',
  'cashPickupCancelledCount',
  'cashPickupExpiredCount',
  'cashPickupAssignedRequiringAttentionCount',
  'registeredAgentsPlatformCount',
] as const;

export type AdminDashboardSummaryKey =
  (typeof ADMIN_DASHBOARD_SUMMARY_KEYS)[number];

/** Allowlisted Super Admin dashboard summary. */
export interface AdminDashboardSummary {
  businessesActiveCount: AdminDashboardMetric;
  businessesSuspendedCount: AdminDashboardMetric;
  customersRegistrationIncompleteCount: AdminDashboardMetric;
  customersRegistrationActiveCount: AdminDashboardMetric;
  cashPickupAwaitingAgentCount: AdminDashboardMetric;
  cashPickupAgentAssignedCount: AdminDashboardMetric;
  cashPickupCompletedCount: AdminDashboardMetric;
  cashPickupCancelledCount: AdminDashboardMetric;
  cashPickupExpiredCount: AdminDashboardMetric;
  /**
   * Intentionally unavailable — no durable “attention” status beyond
   * agent_assigned (see cashPickupAgentAssignedCount).
   */
  cashPickupAssignedRequiringAttentionCount: AdminDashboardMetric;
  /** Intentionally unavailable — no exact platform-wide staff count. */
  registeredAgentsPlatformCount: AdminDashboardMetric;
}

export interface GetAdminDashboardSummaryResponse {
  summary: AdminDashboardSummary;
}

/** Empty-request allowlist only. */
export type GetAdminDashboardSummaryInput = Record<string, never>;

export type AdminDashboardSummaryErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminDashboardSummaryError {
  kind: AdminDashboardSummaryErrorKind;
  message: string;
  code?: string;
}
