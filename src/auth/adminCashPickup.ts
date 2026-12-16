import type {
  AdminCashPickupAssignmentState,
  AdminCashPickupAssignmentView,
  AdminCashPickupDispatchSummary,
  AdminCashPickupDispatchView,
  AdminCashPickupError,
  AdminCashPickupErrorKind,
  AdminCashPickupHoldState,
  AdminCashPickupMonitorStatus,
  AdminCashPickupRequestView,
  AdminCashPickupTransactionType,
  AdminCashPickupVendorType,
  GetAdminCashPickupRequestResponse,
  ListAdminCashPickupRequestsResponse,
} from '../types/adminCashPickup';
import {
  ADMIN_CASH_PICKUP_ASSIGNMENT_ASSIGNED,
  ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN,
  ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED,
  ADMIN_CASH_PICKUP_BUSINESS_UNKNOWN_NOTE,
  ADMIN_CASH_PICKUP_DISPATCH_LEDGER_NOTE,
  ADMIN_CASH_PICKUP_HOLD_HELD,
  ADMIN_CASH_PICKUP_HOLD_RELEASED,
  ADMIN_CASH_PICKUP_HOLD_SETTLED,
  ADMIN_CASH_PICKUP_HOLD_UNKNOWN,
  ADMIN_CASH_PICKUP_MONITOR_STATUSES,
  ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE,
  ADMIN_CASH_PICKUP_STATUS_AGENT_ASSIGNED,
  ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT,
  ADMIN_CASH_PICKUP_STATUS_CANCELLED,
  ADMIN_CASH_PICKUP_STATUS_COMPLETED,
  ADMIN_CASH_PICKUP_STATUS_EXPIRED,
} from '../types/adminCashPickup';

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

function isStatus(value: string): value is AdminCashPickupMonitorStatus {
  return (ADMIN_CASH_PICKUP_MONITOR_STATUSES as readonly string[]).includes(
    value
  );
}

function isHoldState(value: string): value is AdminCashPickupHoldState {
  return (
    value === ADMIN_CASH_PICKUP_HOLD_HELD ||
    value === ADMIN_CASH_PICKUP_HOLD_SETTLED ||
    value === ADMIN_CASH_PICKUP_HOLD_RELEASED ||
    value === ADMIN_CASH_PICKUP_HOLD_UNKNOWN
  );
}

function isTxnType(value: string): value is AdminCashPickupTransactionType {
  return value === 'deposit' || value === 'withdrawal' || value === 'purchase';
}

function isVendorType(value: string): value is AdminCashPickupVendorType {
  return value === 'mno' || value === 'bank';
}

function isAssignmentState(
  value: string
): value is AdminCashPickupAssignmentState {
  return (
    value === ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED ||
    value === ADMIN_CASH_PICKUP_ASSIGNMENT_ASSIGNED ||
    value === ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN
  );
}

function isDispatchSummary(
  value: string
): value is AdminCashPickupDispatchSummary {
  return (
    value === 'pending' ||
    value === 'offers_sent' ||
    value === 'no_eligible_agents' ||
    value === 'matching_unavailable' ||
    value === 'later_skipped_at_confirm' ||
    value === 'unknown'
  );
}

export function adminCashPickupErrorMessage(
  kind: AdminCashPickupErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Cash Pickup requests.';
    case 'permission':
      return 'This account is not authorised to view platform Cash Pickup requests.';
    case 'not_found':
      return 'Cash Pickup request was not found.';
    case 'ambiguous_request_id':
      return 'Cash Pickup request id matches multiple documents. Refusing to open an ambiguous result. Return to the list and refresh.';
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

function readErrorDetails(err: unknown): Record<string, unknown> | null {
  if (!err || typeof err !== 'object') return null;
  const root = err as Record<string, unknown>;
  if (root.details && typeof root.details === 'object') {
    return root.details as Record<string, unknown>;
  }
  if (
    root.customData &&
    typeof root.customData === 'object' &&
    (root.customData as Record<string, unknown>).details &&
    typeof (root.customData as Record<string, unknown>).details === 'object'
  ) {
    return (root.customData as Record<string, unknown>).details as Record<
      string,
      unknown
    >;
  }
  return null;
}

export function mapAdminCashPickupError(err: unknown): AdminCashPickupError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminCashPickupError).message === 'string'
  ) {
    return err as AdminCashPickupError;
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
  const details = readErrorDetails(err);
  const reason =
    details && typeof details.reason === 'string'
      ? details.reason.trim()
      : '';

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminCashPickupErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminCashPickupErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminCashPickupErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (
    reason === 'ambiguous_request_id' ||
    /ambiguous/i.test(messageFromServer)
  ) {
    return {
      kind: 'ambiguous_request_id',
      message: adminCashPickupErrorMessage('ambiguous_request_id'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminCashPickupErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminCashPickupErrorMessage('failed_precondition'),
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
      message: adminCashPickupErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminCashPickupErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseAssignment(
  value: unknown
): AdminCashPickupAssignmentView | null {
  const root = asRecord(value);
  if (!root) return null;
  const stateRaw = asTrimmedString(root.state);
  if (!isAssignmentState(stateRaw)) return null;

  return {
    state: stateRaw,
    publicAgentId: readNullableString(root.publicAgentId),
    agentDisplayName: readNullableString(root.agentDisplayName),
    businessId: readNullableString(root.businessId),
    businessName: readNullableString(root.businessName),
    storeId: readNullableString(root.storeId),
    storeName: readNullableString(root.storeName),
    boothId: readNullableString(root.boothId),
    boothName: readNullableString(root.boothName),
    servicePointLabel: readNullableString(root.servicePointLabel),
    assignedAt: readNullableString(root.assignedAt),
    businessUnknownNote:
      stateRaw === ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN
        ? readNullableString(root.businessUnknownNote) ||
          ADMIN_CASH_PICKUP_BUSINESS_UNKNOWN_NOTE
        : readNullableString(root.businessUnknownNote),
  };
}

function parseDispatch(value: unknown): AdminCashPickupDispatchView | null {
  const root = asRecord(value);
  if (!root) return null;
  const summaryRaw = asTrimmedString(root.summary);
  if (!isDispatchSummary(summaryRaw)) return null;
  return {
    ledgerStatus: readNullableString(root.ledgerStatus),
    summary: summaryRaw,
    note:
      asTrimmedString(root.note) || ADMIN_CASH_PICKUP_DISPATCH_LEDGER_NOTE,
  };
}

export function parseAdminCashPickupRequestView(
  value: unknown
): AdminCashPickupRequestView | null {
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

  if (typeof root.acceptanceDeadlinePassed !== 'boolean') return null;
  if (typeof root.hasProviderConfirmation !== 'boolean') return null;

  const holdStateRaw = asTrimmedString(root.holdState);
  if (!isHoldState(holdStateRaw)) return null;

  const assignment = parseAssignment(root.assignment);
  if (!assignment) return null;

  const dispatch = parseDispatch(root.dispatch);
  if (!dispatch) return null;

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
    acceptanceDeadlinePassed: root.acceptanceDeadlinePassed,
    hasProviderConfirmation: root.hasProviderConfirmation,
    providerConfirmationNote:
      asTrimmedString(root.providerConfirmationNote) ||
      ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_NOTE,
    holdState: holdStateRaw,
    assignment,
    dispatch,
    createdAt: readNullableString(root.createdAt),
    assignedAt: readNullableString(root.assignedAt),
    cancelledAt: readNullableString(root.cancelledAt),
    expiredAt: readNullableString(root.expiredAt),
    completedAt: readNullableString(root.completedAt),
  };
}

export function parseListAdminCashPickupRequestsResponse(
  data: unknown
): ListAdminCashPickupRequestsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.requests)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminCashPickupRequests response.',
    } satisfies AdminCashPickupError;
  }
  const requests: AdminCashPickupRequestView[] = [];
  for (const item of root.requests) {
    const mapped = parseAdminCashPickupRequestView(item);
    if (mapped) requests.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { requests, nextPageToken };
}

export function parseGetAdminCashPickupRequestResponse(
  data: unknown
): GetAdminCashPickupRequestResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCashPickupRequest response.',
    } satisfies AdminCashPickupError;
  }
  const request = parseAdminCashPickupRequestView(root.request);
  if (!request) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCashPickupRequest response.',
    } satisfies AdminCashPickupError;
  }
  return { request };
}

export function adminCashPickupStatusLabel(
  status: AdminCashPickupMonitorStatus
): string {
  switch (status) {
    case ADMIN_CASH_PICKUP_STATUS_AWAITING_AGENT:
      return 'Awaiting agent';
    case ADMIN_CASH_PICKUP_STATUS_AGENT_ASSIGNED:
      return 'Agent assigned';
    case ADMIN_CASH_PICKUP_STATUS_COMPLETED:
      return 'Completed';
    case ADMIN_CASH_PICKUP_STATUS_CANCELLED:
      return 'Cancelled';
    case ADMIN_CASH_PICKUP_STATUS_EXPIRED:
      return 'Expired';
    default:
      return status;
  }
}

export function adminCashPickupHoldStateLabel(
  holdState: AdminCashPickupHoldState
): string {
  switch (holdState) {
    case ADMIN_CASH_PICKUP_HOLD_HELD:
      return 'Held';
    case ADMIN_CASH_PICKUP_HOLD_SETTLED:
      return 'Settled';
    case ADMIN_CASH_PICKUP_HOLD_RELEASED:
      return 'Released';
    default:
      return 'Unknown';
  }
}

export function adminCashPickupHoldStateDescription(
  holdState: AdminCashPickupHoldState
): string {
  switch (holdState) {
    case ADMIN_CASH_PICKUP_HOLD_HELD:
      return 'A reservation-fee wallet hold is recorded as held. This view does not offer pay or release actions.';
    case ADMIN_CASH_PICKUP_HOLD_SETTLED:
      return 'The reservation-fee wallet hold is recorded as settled. This is not a Super Admin payout control.';
    case ADMIN_CASH_PICKUP_HOLD_RELEASED:
      return 'The reservation-fee wallet hold is recorded as released. This view does not release holds.';
    default:
      return 'Wallet hold state is unknown for this request. This view does not offer pay or release actions.';
  }
}

export function adminCashPickupDispatchSummaryLabel(
  summary: AdminCashPickupDispatchSummary
): string {
  switch (summary) {
    case 'pending':
      return 'Dispatch pending (saved ledger)';
    case 'offers_sent':
      return 'Offers recorded as sent (saved ledger)';
    case 'no_eligible_agents':
      return 'No eligible agents (saved ledger)';
    case 'matching_unavailable':
      return 'Matching unavailable (saved ledger)';
    case 'later_skipped_at_confirm':
      return 'Later booking skipped at confirm (saved ledger)';
    default:
      return 'Dispatch unknown (saved ledger)';
  }
}

export function formatAdminCashPickupAssignment(
  assignment: AdminCashPickupAssignmentView
): string {
  if (assignment.state === ADMIN_CASH_PICKUP_ASSIGNMENT_UNASSIGNED) {
    return 'Unassigned';
  }
  if (assignment.state === ADMIN_CASH_PICKUP_ASSIGNMENT_BUSINESS_UNKNOWN) {
    return 'Business assignment unavailable';
  }
  const agent =
    assignment.agentDisplayName?.trim() ||
    assignment.publicAgentId ||
    'Agent';
  const parts = [agent];
  const business =
    assignment.businessName?.trim() || assignment.businessId;
  if (business) parts.push(business);
  const store = assignment.storeName?.trim() || assignment.storeId;
  if (store) parts.push(store);
  const booth = assignment.boothName?.trim() || assignment.boothId;
  if (booth) parts.push(booth);
  if (assignment.servicePointLabel?.trim()) {
    parts.push(assignment.servicePointLabel.trim());
  }
  return parts.join(' · ');
}

export const LIVE_ADMIN_CASH_PICKUP_SCOPE_LABEL =
  'Platform Cash Pickup monitoring';

export const LIVE_ADMIN_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL =
  'Agent-entered provider confirmation — not independently verified provider settlement.';

export const LIVE_ADMIN_CASH_PICKUP_DEADLINE_PASSED_LABEL =
  'Acceptance deadline passed — stored status remains Awaiting agent (not Expired).';
