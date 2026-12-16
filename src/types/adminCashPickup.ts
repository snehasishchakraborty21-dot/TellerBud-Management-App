/**
 * Super Admin read-only Cash Pickup monitoring DTOs
 * (listAdminCashPickupRequests / getAdminCashPickupRequest).
 *
 * Platform-wide scope via requireSuperAdmin — never client businessId/role.
 * Statuses: awaiting_agent | agent_assigned | completed | cancelled | expired.
 * acceptanceDeadlinePassed does not rewrite awaiting_agent to expired.
 * hasProviderConfirmation is Agent-entered, not provider settlement.
 * dispatch is the saved offerDispatch ledger, not a live offer countdown.
 */

export const ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT =
  'awaiting_agent' as const;
export const ADMIN_CASH_PICKUP_STATUS_AGENT_ASSIGNED =
  'agent_assigned' as const;
export const ADMIN_CASH_PICKUP_STATUS_COMPLETED = 'completed' as const;
export const ADMIN_CASH_PICKUP_STATUS_CANCELLED = 'cancelled' as const;
export const ADMIN_CASH_PICKUP_STATUS_EXPIRED = 'expired' as const;

export const ADMIN_CASH_PICKUP_MONITOR_STATUSES = [
  ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT,
  ADMIN_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  ADMIN_CASH_PICKUP_STATUS_COMPLETED,
  ADMIN_CASH_PICKUP_STATUS_CANCELLED,
  ADMIN_CASH_PICKUP_STATUS_EXPIRED,
] as const;

export type AdminCashPickupMonitorStatus =
  (typeof ADMIN_CASH_PICKUP_MONITOR_STATUSES)[number];

export const ADMIN_CASH_PICKUP_HOLD_HELD = 'held' as const;
export const ADMIN_CASH_PICKUP_HOLD_SETTLED = 'settled' as const;
export const ADMIN_CASH_PICKUP_HOLD_RELEASED = 'released' as const;
export const ADMIN_CASH_PICKUP_HOLD_UNKNOWN = 'unknown' as const;

export type AdminCashPickupHoldState =
  | typeof ADMIN_CASH_PICKUP_HOLD_HELD
  | typeof ADMIN_CASH_PICKUP_HOLD_SETTLED
  | typeof ADMIN_CASH_PICKUP_HOLD_RELEASED
  | typeof ADMIN_CASH_PICKUP_HOLD_UNKNOWN;

export const ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED = 'unassigned' as const;
export const ADMIN_CASH_PICKUP_ASSIGNMENT_ASSIGNED = 'assigned' as const;
export const ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN =
  'assigned_business_unknown' as const;

export type AdminCashPickupAssignmentState =
  | typeof ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED
  | typeof ADMIN_CASH_PICKUP_ASSIGNMENT_ASSIGNED
  | typeof ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN;

export type AdminCashPickupDispatchSummary =
  | 'pending'
  | 'offers_sent'
  | 'no_eligible_agents'
  | 'matching_unavailable'
  | 'later_skipped_at_confirm'
  | 'unknown';

export type AdminCashPickupTransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'purchase';

export type AdminCashPickupVendorType = 'mno' | 'bank';

export const DEFAULT_ADMIN_CASH_PICKUP_PAGE_SIZE = 20;
export const MAX_ADMIN_CASH_PICKUP_PAGE_SIZE = 50;

export const ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE =
  'hasProviderConfirmation reflects an Agent-entered provider reference ' +
  'only. It is not provider settlement or independently verified payment.';

export const ADMIN_CASH_PICKUP_DISPATCH_LEDGER_NOTE =
  'Dispatch ledger reflects the last recorded offer fan-out outcome on the ' +
  'request. It is not a live Agent offer countdown or a guarantee that ' +
  'offers remain open.';

export const ADMIN_CASH_PICKUP_BUSINESS_UNKNOWN_NOTE =
  'Assigned before an immutable business snapshot was saved. Business ' +
  'ownership is unknown and is not inferred from the Agent\'s current ' +
  'business.';

export interface AdminCashPickupAssignmentView {
  state: AdminCashPickupAssignmentState;
  publicAgentId: string | null;
  agentDisplayName: string | null;
  businessId: string | null;
  businessName: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  servicePointLabel: string | null;
  assignedAt: string | null;
  businessUnknownNote: string | null;
}

export interface AdminCashPickupDispatchView {
  ledgerStatus: string | null;
  summary: AdminCashPickupDispatchSummary;
  note: string;
}

export interface AdminCashPickupRequestView {
  requestId: string;
  serviceType: 'cashPickup';
  transactionType: AdminCashPickupTransactionType;
  currency: 'ZMW';
  amount: string;
  reservationFee: string | null;
  vendorType: AdminCashPickupVendorType;
  vendorName: string;
  vendorCode: string;
  status: AdminCashPickupMonitorStatus;
  acceptanceDeadlinePassed: boolean;
  hasProviderConfirmation: boolean;
  providerConfirmationNote: string;
  holdState: AdminCashPickupHoldState;
  assignment: AdminCashPickupAssignmentView;
  dispatch: AdminCashPickupDispatchView;
  createdAt: string | null;
  assignedAt: string | null;
  cancelledAt: string | null;
  expiredAt: string | null;
  completedAt: string | null;
}

export interface ListAdminCashPickupRequestsResponse {
  requests: AdminCashPickupRequestView[];
  nextPageToken: string | null;
}

export interface GetAdminCashPickupRequestResponse {
  request: AdminCashPickupRequestView;
}

export interface ListAdminCashPickupRequestsInput {
  status?: AdminCashPickupMonitorStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type AdminCashPickupErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'ambiguous_request_id'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminCashPickupError {
  kind: AdminCashPickupErrorKind;
  message: string;
  code?: string;
}
