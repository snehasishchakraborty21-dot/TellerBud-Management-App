/**
 * Business Owner read-only Agent roster DTOs
 * (listBusinessOwnerAgents / getBusinessOwnerAgent).
 *
 * Scope is session.businessId only — never client businessId.
 * accountStatus filter: Active | Inactive | Suspended.
 * availabilityPreference null ≠ Offline.
 * effectiveAvailable null = unavailable data, not offline.
 * openShift store/booth are shift-start snapshot, not current placement.
 */

export const OWNER_AGENT_STATUS_ACTIVE = 'Active' as const;
export const OWNER_AGENT_STATUS_INACTIVE = 'Inactive' as const;
export const OWNER_AGENT_STATUS_SUSPENDED = 'Suspended' as const;

export const OWNER_AGENT_ACCOUNT_STATUSES = [
  OWNER_AGENT_STATUS_ACTIVE,
  OWNER_AGENT_STATUS_INACTIVE,
  OWNER_AGENT_STATUS_SUSPENDED,
] as const;

export type OwnerAgentAccountStatus =
  (typeof OWNER_AGENT_ACCOUNT_STATUSES)[number];

export const DEFAULT_OWNER_AGENTS_PAGE_SIZE = 20;
export const MAX_OWNER_AGENTS_PAGE_SIZE = 50;

export const OWNER_AGENT_PUBLIC_ID_PATTERN = /^TB-AGT-\d{6}$/;

export interface BusinessOwnerAgentOpenShiftSummary {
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

export interface BusinessOwnerAgentView {
  publicAgentId: string;
  displayName: string;
  accountStatus: OwnerAgentAccountStatus;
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
  openShift: BusinessOwnerAgentOpenShiftSummary | null;
}

export interface ListBusinessOwnerAgentsResponse {
  agents: BusinessOwnerAgentView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerAgentResponse {
  agent: BusinessOwnerAgentView;
}

export interface ListBusinessOwnerAgentsInput {
  status?: OwnerAgentAccountStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerAgentsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerAgentsError {
  kind: BusinessOwnerAgentsErrorKind;
  message: string;
  code?: string;
}
