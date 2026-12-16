/**
 * Business Owner read-only Cash Pickup monitoring DTOs
 * (listBusinessOwnerCashPickupRequests / getBusinessOwnerCashPickupRequest).
 *
 * Scope is assignedBusinessId from the accept-time snapshot — never client
 * businessId. Statuses: agent_assigned | completed only.
 * hasProviderConfirmation is Agent-entered, not provider settlement.
 */

export const OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED =
  'agent_assigned' as const;
export const OWNER_CASH_PICKUP_STATUS_COMPLETED = 'completed' as const;

export type OwnerCashPickupMonitorStatus =
  | typeof OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED
  | typeof OWNER_CASH_PICKUP_STATUS_COMPLETED;

export const OWNER_CASH_PICKUP_HOLD_HELD = 'held' as const;
export const OWNER_CASH_PICKUP_HOLD_SETTLED = 'settled' as const;
export const OWNER_CASH_PICKUP_HOLD_RELEASED = 'released' as const;
export const OWNER_CASH_PICKUP_HOLD_UNKNOWN = 'unknown' as const;

export type OwnerCashPickupHoldState =
  | typeof OWNER_CASH_PICKUP_HOLD_HELD
  | typeof OWNER_CASH_PICKUP_HOLD_SETTLED
  | typeof OWNER_CASH_PICKUP_HOLD_RELEASED
  | typeof OWNER_CASH_PICKUP_HOLD_UNKNOWN;

export type OwnerCashPickupTransactionType =
  | 'deposit'
  | 'withdrawal'
  | 'purchase';

export type OwnerCashPickupVendorType = 'mno' | 'bank';

export const DEFAULT_OWNER_CASH_PICKUP_PAGE_SIZE = 20;
export const MAX_OWNER_CASH_PICKUP_PAGE_SIZE = 50;

export const OWNER_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE =
  'hasProviderConfirmation reflects an Agent-entered provider reference ' +
  'only. It is not provider settlement or independently verified payment.';

export interface BusinessOwnerCashPickupAssignedView {
  publicAgentId: string;
  agentDisplayName: string | null;
  businessId: string;
  businessName: string | null;
  storeId: string;
  storeName: string | null;
  boothId: string;
  boothName: string | null;
  servicePointLabel: string | null;
  assignedAt: string;
}

export interface BusinessOwnerCashPickupRequestView {
  requestId: string;
  serviceType: 'cashPickup';
  transactionType: OwnerCashPickupTransactionType;
  currency: 'ZMW';
  amount: string;
  reservationFee: string | null;
  vendorType: OwnerCashPickupVendorType;
  vendorName: string;
  vendorCode: string;
  status: OwnerCashPickupMonitorStatus;
  hasProviderConfirmation: boolean;
  providerConfirmationNote: string;
  holdState: OwnerCashPickupHoldState;
  assigned: BusinessOwnerCashPickupAssignedView;
  createdAt: string | null;
  completedAt: string | null;
}

export interface ListBusinessOwnerCashPickupRequestsResponse {
  requests: BusinessOwnerCashPickupRequestView[];
  nextPageToken: string | null;
}

export interface GetBusinessOwnerCashPickupRequestResponse {
  request: BusinessOwnerCashPickupRequestView;
}

export interface ListBusinessOwnerCashPickupRequestsInput {
  status?: OwnerCashPickupMonitorStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessOwnerCashPickupErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerCashPickupError {
  kind: BusinessOwnerCashPickupErrorKind;
  message: string;
  code?: string;
}
