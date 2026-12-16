/**
 * Business Admin read-only Cash Pickup monitoring DTOs
 * (listBusinessAdminCashPickupRequests / getBusinessAdminCashPickupRequest).
 *
 * Wire shape mirrors Owner assigned Cash Pickup. BA service/authorization stay
 * separate. Never send businessId — scope is the signed-in BA session.
 * Statuses: agent_assigned | completed only. hasProviderConfirmation is
 * Agent-entered, not provider settlement.
 */

export type {
  OwnerCashPickupMonitorStatus,
  OwnerCashPickupHoldState,
  OwnerCashPickupTransactionType,
  OwnerCashPickupVendorType,
  BusinessOwnerCashPickupAssignedView as BusinessAdminCashPickupAssignedView,
  BusinessOwnerCashPickupRequestView as BusinessAdminCashPickupRequestView,
  ListBusinessOwnerCashPickupRequestsResponse as ListBusinessAdminCashPickupRequestsResponse,
  GetBusinessOwnerCashPickupRequestResponse as GetBusinessAdminCashPickupRequestResponse,
} from './businessOwnerCashPickup';

export {
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED as BA_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED as BA_CASH_PICKUP_STATUS_COMPLETED,
  OWNER_CASH_PICKUP_HOLD_HELD as BA_CASH_PICKUP_HOLD_HELD,
  OWNER_CASH_PICKUP_HOLD_SETTLED as BA_CASH_PICKUP_HOLD_SETTLED,
  OWNER_CASH_PICKUP_HOLD_RELEASED as BA_CASH_PICKUP_HOLD_RELEASED,
  OWNER_CASH_PICKUP_HOLD_UNKNOWN as BA_CASH_PICKUP_HOLD_UNKNOWN,
  OWNER_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE as BA_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE,
  DEFAULT_OWNER_CASH_PICKUP_PAGE_SIZE as DEFAULT_BA_CASH_PICKUP_PAGE_SIZE,
  MAX_OWNER_CASH_PICKUP_PAGE_SIZE as MAX_BA_CASH_PICKUP_PAGE_SIZE,
} from './businessOwnerCashPickup';

import type { OwnerCashPickupMonitorStatus } from './businessOwnerCashPickup';

export interface ListBusinessAdminCashPickupRequestsInput {
  status?: OwnerCashPickupMonitorStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminCashPickupErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminCashPickupError {
  kind: BusinessAdminCashPickupErrorKind;
  message: string;
  code?: string;
}
