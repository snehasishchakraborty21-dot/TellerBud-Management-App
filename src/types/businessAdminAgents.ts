/**
 * Business Admin read-only Agent roster DTOs
 * (listBusinessAdminAgents / getBusinessAdminAgent).
 *
 * Scope is session.businessId only — never client businessId.
 * Shape mirrors Owner roster views; BA service/authorization stay separate.
 * availabilityPreference null ≠ Offline.
 * effectiveAvailable null = unavailable data, not offline.
 * openShift store/booth are shift-start snapshot, not current placement.
 */

export const BA_AGENT_STATUS_ACTIVE = 'Active' as const;
export const BA_AGENT_STATUS_INACTIVE = 'Inactive' as const;
export const BA_AGENT_STATUS_SUSPENDED = 'Suspended' as const;

export const BA_AGENT_ACCOUNT_STATUSES = [
  BA_AGENT_STATUS_ACTIVE,
  BA_AGENT_STATUS_INACTIVE,
  BA_AGENT_STATUS_SUSPENDED,
] as const;

export type BusinessAdminAgentAccountStatus =
  (typeof BA_AGENT_ACCOUNT_STATUSES)[number];

export const DEFAULT_BA_AGENTS_PAGE_SIZE = 20;
export const MAX_BA_AGENTS_PAGE_SIZE = 50;

export const BA_AGENT_PUBLIC_ID_PATTERN = /^TB-AGT-\d{6}$/;

export interface BusinessAdminAgentOpenShiftSummary {
  shiftId: string;
  startedAt: string;
  businessDate: string;
  /** Placement snapshot saved at shift start — not live booth. */
  storeId: string;
  boothId: string;
  storeName: string | null;
  boothName: string | null;
  servicePointName: string | null;
}

export interface BusinessAdminAgentView {
  publicAgentId: string;
  displayName: string;
  accountStatus: BusinessAdminAgentAccountStatus;
  storeId: string | null;
  boothId: string | null;
  storeName: string | null;
  boothName: string | null;
  authProvisioned: boolean;
  createdAt: string | null;
  /**
   * Saved Online/Offline preference when a verified Agent account exists.
   * Null = unavailable account data — not Offline.
   */
  availabilityPreference: boolean | null;
  availabilityUpdatedAt: string | null;
  /**
   * Dispatch-ready when safely computable; null when Agent account data is
   * unavailable. Never means checked-in or on an active request.
   */
  effectiveAvailable: boolean | null;
  openShift: BusinessAdminAgentOpenShiftSummary | null;
}

export interface ListBusinessAdminAgentsResponse {
  agents: BusinessAdminAgentView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminAgentResponse {
  agent: BusinessAdminAgentView;
}

export interface ListBusinessAdminAgentsInput {
  status?: BusinessAdminAgentAccountStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminAgentsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminAgentsError {
  kind: BusinessAdminAgentsErrorKind;
  message: string;
  code?: string;
}
