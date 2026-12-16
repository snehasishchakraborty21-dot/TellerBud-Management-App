/**
 * Super Admin Service Modes DTOs
 * (listAdminServiceModes / getAdminServiceMode — Step 22Y).
 *
 * Server-owned PHASE1_SERVICE_MODES catalog. No TB-SVC-* ids, Active/Inactive
 * toggles, Cash Delivery, conflated A2A Liquidity, eligible-provider counts,
 * or fabricated fee schedules.
 */

export const ADMIN_SERVICE_MODE_CODES = [
  'cashPickup',
  'walkIn',
  'peerCashFloat',
  'ownerCashFloat',
] as const;

export type AdminServiceModeCode = (typeof ADMIN_SERVICE_MODE_CODES)[number];

export const ADMIN_SERVICE_MODE_INITIATOR_ROLES = [
  'customer',
  'agent',
  'business_owner',
] as const;

export type AdminServiceModeInitiatorRole =
  (typeof ADMIN_SERVICE_MODE_INITIATOR_ROLES)[number];

export const ADMIN_SERVICE_MODE_OUTCOME_KINDS = [
  'request_requiring_completion',
  'recorded_agent_assertion',
  'liquidity_request_with_receipts',
] as const;

export type AdminServiceModeOutcomeKind =
  (typeof ADMIN_SERVICE_MODE_OUTCOME_KINDS)[number];

export const ADMIN_SERVICE_MODE_SCHEDULINGS = [
  'now_or_later',
  'immediate',
  'owner_review_then_fulfil',
] as const;

export type AdminServiceModeScheduling =
  (typeof ADMIN_SERVICE_MODE_SCHEDULINGS)[number];

export const ADMIN_RESERVATION_FEE_STATUSES = [
  'configured',
  'not_applicable',
  'unavailable',
] as const;

export type AdminReservationFeeStatus =
  (typeof ADMIN_RESERVATION_FEE_STATUSES)[number];

export const ADMIN_SERVICE_MODE_CATALOG_SOURCE = 'PHASE1_SERVICE_MODES' as const;
export type AdminServiceModeCatalogSource =
  typeof ADMIN_SERVICE_MODE_CATALOG_SOURCE;

export const ADMIN_SERVICE_MODE_DEFINITION_SOURCE =
  'server_owned_code' as const;
export type AdminServiceModeDefinitionSource =
  typeof ADMIN_SERVICE_MODE_DEFINITION_SOURCE;

export const DEFAULT_ADMIN_SERVICE_MODES_PAGE_SIZE = 20;
export const MAX_ADMIN_SERVICE_MODES_PAGE_SIZE = 50;

export interface AdminServiceModeRequestOrTransactionTypes {
  status: 'defined' | 'unavailable';
  values: string[] | null;
  reason: string | null;
}

/** Summary fee block on list rows (rates only on get). */
export interface AdminServiceModeReservationFeeSummary {
  status: AdminReservationFeeStatus;
  source: string;
  reason: string | null;
}

/**
 * Allowlisted reservation-fee facts for SA detail reads.
 * Missing Cash Pickup config → unavailable (never fabricated zeros).
 */
export interface AdminServiceModeReservationFee {
  status: AdminReservationFeeStatus;
  source: string;
  reason: string | null;
  currency: 'ZMW' | null;
  percentageRatePercent: number | null;
  timeRatePerMinuteZmw: number | null;
  flatComponentZmw: number | null;
  agentVisibleSharePercent: number | null;
  formulaSummary: string | null;
  walletHoldRule: string | null;
}

/** Allowlisted Service Modes directory row from listAdminServiceModes. */
export interface AdminServiceModeListItem {
  serviceCode: AdminServiceModeCode;
  displayName: string;
  catalogSource: AdminServiceModeCatalogSource;
  modeDefinitionSource: AdminServiceModeDefinitionSource;
  initiatorRoles: AdminServiceModeInitiatorRole[];
  customerCanInitiate: boolean;
  agentCanInitiate: boolean;
  businessOwnerParticipates: boolean;
  scheduling: AdminServiceModeScheduling;
  requestOrTransactionTypes: AdminServiceModeRequestOrTransactionTypes;
  outcomeKind: AdminServiceModeOutcomeKind;
  outcomeNotes: string;
  reservationFee: AdminServiceModeReservationFeeSummary;
  durableIdentifiers: string;
}

export interface AdminServiceModeDetails extends AdminServiceModeListItem {
  primaryModules: string[];
  reservationFeeDetails: AdminServiceModeReservationFee;
}

export interface ListAdminServiceModesInput {
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListAdminServiceModesResponse {
  serviceModes: AdminServiceModeListItem[];
  nextPageToken: string | null;
}

export interface GetAdminServiceModeResponse {
  serviceMode: AdminServiceModeDetails;
}

export type AdminServiceModesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminServiceModesError {
  kind: AdminServiceModesErrorKind;
  message: string;
  code?: string;
}
