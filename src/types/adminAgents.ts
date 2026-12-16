/**
 * Super Admin Agent roster DTOs (listAdminAgents / getAdminAgent).
 *
 * Requires explicit businessId from listAdminBusinesses — never inferred from
 * URL path alone. Separate from Owner listBusinessOwnerAgents /
 * getBusinessOwnerAgent and from thin Business Details
 * listAdminBusinessAgents / getAdminBusinessAgent.
 *
 * accountStatus filter: Active | Inactive | Suspended.
 * availabilityPreference / effectiveAvailable null = Unavailable (not Offline).
 * openShift store/booth are shift-start snapshot, not current placement.
 */

import { ADMIN_BUSINESS_ID_PATTERN } from './adminBusinesses';

export { ADMIN_BUSINESS_ID_PATTERN };

export const ADMIN_AGENT_STATUS_ACTIVE = 'Active' as const;
export const ADMIN_AGENT_STATUS_INACTIVE = 'Inactive' as const;
export const ADMIN_AGENT_STATUS_SUSPENDED = 'Suspended' as const;

export const ADMIN_AGENT_ACCOUNT_STATUSES = [
  ADMIN_AGENT_STATUS_ACTIVE,
  ADMIN_AGENT_STATUS_INACTIVE,
  ADMIN_AGENT_STATUS_SUSPENDED,
] as const;

export type AdminAgentAccountStatus =
  (typeof ADMIN_AGENT_ACCOUNT_STATUSES)[number];

export const DEFAULT_ADMIN_AGENTS_PAGE_SIZE = 20;
export const MAX_ADMIN_AGENTS_PAGE_SIZE = 50;

export const ADMIN_AGENT_PUBLIC_ID_PATTERN = /^TB-AGT-\d{6}$/;

export interface AdminAgentOpenShiftSummary {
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

export interface AdminAgentView {
  publicAgentId: string;
  displayName: string;
  accountStatus: AdminAgentAccountStatus;
  storeId: string | null;
  boothId: string | null;
  storeName: string | null;
  boothName: string | null;
  authProvisioned: boolean;
  createdAt: string | null;
  /**
   * Saved Online/Offline preference when a verified Agent account exists.
   * Null = Unavailable — not Offline.
   */
  availabilityPreference: boolean | null;
  availabilityUpdatedAt: string | null;
  /**
   * Dispatch-ready when safely computable; null = Unavailable data.
   * Never means checked-in or on an active request.
   */
  effectiveAvailable: boolean | null;
  openShift: AdminAgentOpenShiftSummary | null;
}

export interface ListAdminAgentsResponse {
  agents: AdminAgentView[];
  nextPageToken: string | null;
}

export interface GetAdminAgentResponse {
  agent: AdminAgentView;
}

export interface ListAdminAgentsInput {
  businessId: string;
  status?: AdminAgentAccountStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export interface GetAdminAgentInput {
  businessId: string;
  publicAgentId: string;
}

export type AdminAgentsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminAgentsError {
  kind: AdminAgentsErrorKind;
  message: string;
  code?: string;
}
