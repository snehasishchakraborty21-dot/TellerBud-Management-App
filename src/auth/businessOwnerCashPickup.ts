import type {
  BusinessOwnerCashPickupAssignedView,
  BusinessOwnerCashPickupError,
  BusinessOwnerCashPickupErrorKind,
  BusinessOwnerCashPickupRequestView,
  GetBusinessOwnerCashPickupRequestResponse,
  ListBusinessOwnerCashPickupRequestsResponse,
  OwnerCashPickupHoldState,
  OwnerCashPickupMonitorStatus,
  OwnerCashPickupTransactionType,
  OwnerCashPickupVendorType,
} from '../types/businessOwnerCashPickup';
import {
  OWNER_CASH_PICKUP_HOLD_HELD,
  OWNER_CASH_PICKUP_HOLD_RELEASED,
  OWNER_CASH_PICKUP_HOLD_SETTLED,
  OWNER_CASH_PICKUP_HOLD_UNKNOWN,
  OWNER_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE,
  OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  OWNER_CASH_PICKUP_STATUS_COMPLETED,
} from '../types/businessOwnerCashPickup';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function isStatus(value: string): value is OwnerCashPickupMonitorStatus {
  return (
    value === OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED ||
    value === OWNER_CASH_PICKUP_STATUS_COMPLETED
  );
}

function isHoldState(value: string): value is OwnerCashPickupHoldState {
  return (
    value === OWNER_CASH_PICKUP_HOLD_HELD ||
    value === OWNER_CASH_PICKUP_HOLD_SETTLED ||
    value === OWNER_CASH_PICKUP_HOLD_RELEASED ||
    value === OWNER_CASH_PICKUP_HOLD_UNKNOWN
  );
}

function isTxnType(value: string): value is OwnerCashPickupTransactionType {
  return value === 'deposit' || value === 'withdrawal' || value === 'purchase';
}

function isVendorType(value: string): value is OwnerCashPickupVendorType {
  return value === 'mno' || value === 'bank';
}

export function businessOwnerCashPickupErrorMessage(
  kind: BusinessOwnerCashPickupErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view assigned Cash Pickup requests.';
    case 'permission':
      return 'This account is not authorised to view Cash Pickup requests for this Business.';
    case 'not_found':
      return 'Cash Pickup request was not found for this Business Owner.';
    case 'invalid_argument':
      return 'Invalid Cash Pickup request.';
    case 'failed_precondition':
      return 'Cash Pickup request cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Cash Pickup requests are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Cash Pickup requests right now. Please try again.';
  }
}

export function mapBusinessOwnerCashPickupError(
  err: unknown
): BusinessOwnerCashPickupError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerCashPickupError).message === 'string'
  ) {
    return err as BusinessOwnerCashPickupError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: businessOwnerCashPickupErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerCashPickupErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessOwnerCashPickupErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerCashPickupErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessOwnerCashPickupErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: businessOwnerCashPickupErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerCashPickupErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseAssigned(
  value: unknown
): BusinessOwnerCashPickupAssignedView | null {
  const root = asRecord(value);
  if (!root) return null;
  const publicAgentId = asTrimmedString(root.publicAgentId);
  const businessId = asTrimmedString(root.businessId);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  const assignedAt = asTrimmedString(root.assignedAt);
  if (!publicAgentId || !businessId || !storeId || !boothId || !assignedAt) {
    return null;
  }
  return {
    publicAgentId,
    agentDisplayName: readNullableString(root.agentDisplayName),
    businessId,
    businessName: readNullableString(root.businessName),
    storeId,
    storeName: readNullableString(root.storeName),
    boothId,
    boothName: readNullableString(root.boothName),
    servicePointLabel: readNullableString(root.servicePointLabel),
    assignedAt,
  };
}

export function parseBusinessOwnerCashPickupRequestView(
  value: unknown
): BusinessOwnerCashPickupRequestView | null {
  const root = asRecord(value);
  if (!root) return null;

  const requestId = asTrimmedString(root.requestId);
  if (!requestId) return null;
  if (asTrimmedString(root.serviceType) !== 'cashPickup') return null;

  const transactionType = asTrimmedString(root.transactionType);
  if (!isTxnType(transactionType)) return null;

  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  const amount = asTrimmedString(root.amount);
  if (!amount) return null;

  const vendorType = asTrimmedString(root.vendorType);
  if (!isVendorType(vendorType)) return null;

  const vendorName = asTrimmedString(root.vendorName);
  const vendorCode = asTrimmedString(root.vendorCode);
  if (!vendorName || !vendorCode) return null;

  const status = asTrimmedString(root.status);
  if (!isStatus(status)) return null;

  if (typeof root.hasProviderConfirmation !== 'boolean') return null;

  const holdStateRaw = asTrimmedString(root.holdState);
  if (!isHoldState(holdStateRaw)) return null;

  const assigned = parseAssigned(root.assigned);
  if (!assigned) return null;

  return {
    requestId,
    serviceType: 'cashPickup',
    transactionType,
    currency: 'ZMW',
    amount,
    reservationFee: readNullableString(root.reservationFee),
    vendorType,
    vendorName,
    vendorCode,
    status,
    hasProviderConfirmation: root.hasProviderConfirmation,
    providerConfirmationNote:
      asTrimmedString(root.providerConfirmationNote) ||
      OWNER_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE,
    holdState: holdStateRaw,
    assigned,
    createdAt: readNullableString(root.createdAt),
    completedAt: readNullableString(root.completedAt),
  };
}

export function parseListBusinessOwnerCashPickupRequestsResponse(
  data: unknown
): ListBusinessOwnerCashPickupRequestsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.requests)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerCashPickupRequests response.',
    } satisfies BusinessOwnerCashPickupError;
  }
  const requests: BusinessOwnerCashPickupRequestView[] = [];
  for (const item of root.requests) {
    const mapped = parseBusinessOwnerCashPickupRequestView(item);
    if (mapped) requests.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { requests, nextPageToken };
}

export function parseGetBusinessOwnerCashPickupRequestResponse(
  data: unknown
): GetBusinessOwnerCashPickupRequestResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerCashPickupRequest response.',
    } satisfies BusinessOwnerCashPickupError;
  }
  const request = parseBusinessOwnerCashPickupRequestView(root.request);
  if (!request) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerCashPickupRequest response.',
    } satisfies BusinessOwnerCashPickupError;
  }
  return { request };
}

export function ownerCashPickupStatusLabel(
  status: OwnerCashPickupMonitorStatus
): string {
  return status === OWNER_CASH_PICKUP_STATUS_AGENT_ASSIGNED
    ? 'Agent assigned'
    : 'Completed';
}

export function ownerCashPickupHoldStateLabel(
  holdState: OwnerCashPickupHoldState
): string {
  switch (holdState) {
    case OWNER_CASH_PICKUP_HOLD_HELD:
      return 'Held';
    case OWNER_CASH_PICKUP_HOLD_SETTLED:
      return 'Settled';
    case OWNER_CASH_PICKUP_HOLD_RELEASED:
      return 'Released';
    default:
      return 'Unknown';
  }
}

export function ownerCashPickupHoldStateDescription(
  holdState: OwnerCashPickupHoldState
): string {
  switch (holdState) {
    case OWNER_CASH_PICKUP_HOLD_HELD:
      return 'A reservation-fee wallet hold is recorded as held. Business Owners cannot pay or release holds from this view.';
    case OWNER_CASH_PICKUP_HOLD_SETTLED:
      return 'The reservation-fee wallet hold is recorded as settled. This is not Owner-controlled payment.';
    case OWNER_CASH_PICKUP_HOLD_RELEASED:
      return 'The reservation-fee wallet hold is recorded as released. Business Owners cannot release holds from this view.';
    default:
      return 'Wallet hold state is unknown for this request. Business Owners cannot pay or release holds from this view.';
  }
}

export function formatOwnerCashPickupAssignment(
  assigned: BusinessOwnerCashPickupAssignedView
): string {
  const agent =
    assigned.agentDisplayName?.trim() || assigned.publicAgentId;
  const store = assigned.storeName?.trim() || assigned.storeId;
  const booth = assigned.boothName?.trim() || assigned.boothId;
  const parts = [agent, store, booth];
  if (assigned.servicePointLabel?.trim()) {
    parts.push(assigned.servicePointLabel.trim());
  }
  return parts.join(' · ');
}

export const LIVE_CASH_PICKUP_SCOPE_LABEL = 'Assigned to your business';

export const LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL =
  'Agent-entered provider confirmation — not independently verified provider settlement.';
