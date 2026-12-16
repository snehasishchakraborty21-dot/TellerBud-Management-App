import type {
  BaPeerCashFloatParticipantView,
  BaPeerCashFloatReceiptView,
  BaPeerCashFloatRequestStatus,
  BaPeerCashFloatRequestType,
  BaPeerCashFloatVendorType,
  BusinessAdminPeerCashFloatError,
  BusinessAdminPeerCashFloatErrorKind,
  BusinessAdminPeerCashFloatRequestView,
  GetBusinessAdminPeerCashFloatRequestResponse,
  ListBusinessAdminPeerCashFloatRequestsResponse,
} from '../types/businessAdminPeerCashFloat';
import {
  BA_PEER_CF_REQ_ID_PATTERN,
  BA_PEER_CF_REQ_RECEIPT_NOTE,
  BA_PEER_CF_REQ_STATUS_CANCELLED,
  BA_PEER_CF_REQ_STATUS_COMPLETED,
  BA_PEER_CF_REQ_STATUS_IN_PROGRESS,
  BA_PEER_CF_REQ_STATUS_MATCHED,
  BA_PEER_CF_REQ_STATUS_NO_AGENT,
  BA_PEER_CF_REQ_STATUS_SEARCHING,
  BA_PEER_CF_REQ_STATUS_TIMED_OUT,
  BA_PEER_CF_REQ_STATUSES,
  BA_PEER_CF_REQ_TYPES,
} from '../types/businessAdminPeerCashFloat';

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

function isStatus(value: string): value is BaPeerCashFloatRequestStatus {
  return (BA_PEER_CF_REQ_STATUSES as readonly string[]).includes(value);
}

function isRequestType(value: string): value is BaPeerCashFloatRequestType {
  return (BA_PEER_CF_REQ_TYPES as readonly string[]).includes(value);
}

function isVendorType(value: string): value is BaPeerCashFloatVendorType {
  return value === 'mno' || value === 'bank';
}

export function businessAdminPeerCashFloatErrorMessage(
  kind: BusinessAdminPeerCashFloatErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Agent-to-Agent Liquidity requests.';
    case 'permission':
      return 'This account is not authorised to view Agent-to-Agent Liquidity for this Business.';
    case 'not_found':
      return 'Agent Liquidity request was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid Agent Liquidity request.';
    case 'failed_precondition':
      return 'Agent Liquidity request cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Agent Liquidity requests are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Agent Liquidity requests right now. Please try again.';
  }
}

export function mapBusinessAdminPeerCashFloatError(
  err: unknown
): BusinessAdminPeerCashFloatError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminPeerCashFloatError).message === 'string'
  ) {
    return err as BusinessAdminPeerCashFloatError;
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
      message: businessAdminPeerCashFloatErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminPeerCashFloatErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminPeerCashFloatErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminPeerCashFloatErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminPeerCashFloatErrorMessage('failed_precondition'),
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
      message: businessAdminPeerCashFloatErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminPeerCashFloatErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseParticipant(
  value: unknown
): BaPeerCashFloatParticipantView | null {
  const root = asRecord(value);
  if (!root) return null;
  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!publicAgentId) return null;
  return {
    publicAgentId,
    displayName: readNullableString(root.displayName),
    storeId: readNullableString(root.storeId),
    storeName: readNullableString(root.storeName),
    boothId: readNullableString(root.boothId),
    boothName: readNullableString(root.boothName),
    businessId: readNullableString(root.businessId),
  };
}

function parseReceipt(value: unknown): BaPeerCashFloatReceiptView | null {
  const root = asRecord(value);
  if (!root) return null;
  if (root.receivedFullAmount !== true) return null;

  const amount = asTrimmedString(root.amount);
  const recordedAt = asTrimmedString(root.recordedAt);
  const confirmedByPublicAgentId = asTrimmedString(
    root.confirmedByPublicAgentId
  );
  if (!amount || !recordedAt || !confirmedByPublicAgentId) return null;

  const amountNgwee =
    typeof root.amountNgwee === 'number' &&
    Number.isSafeInteger(root.amountNgwee) &&
    root.amountNgwee > 0
      ? root.amountNgwee
      : null;
  if (amountNgwee === null) return null;

  const vendorTypeRaw = readNullableString(root.vendorType);
  const vendorType =
    vendorTypeRaw && isVendorType(vendorTypeRaw) ? vendorTypeRaw : null;

  return {
    receivedFullAmount: true,
    amount,
    amountNgwee,
    currency: 'ZMW',
    recordedAt,
    confirmedByPublicAgentId,
    vendorType,
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
  };
}

/**
 * Parse one allowlisted peer request row.
 * Returns null for unmappable / foreign shapes (skipped in list; get throws).
 */
export function parseBusinessAdminPeerCashFloatRequestView(
  value: unknown
): BusinessAdminPeerCashFloatRequestView | null {
  const root = asRecord(value);
  if (!root) return null;

  const requestId = asTrimmedString(root.requestId);
  if (!requestId || !BA_PEER_CF_REQ_ID_PATTERN.test(requestId)) return null;

  const statusRaw = asTrimmedString(root.status);
  if (!statusRaw || !isStatus(statusRaw)) return null;

  const requestTypeRaw = asTrimmedString(root.requestType);
  if (!requestTypeRaw || !isRequestType(requestTypeRaw)) return null;

  const amount = asTrimmedString(root.amount);
  const createdAt = asTrimmedString(root.createdAt);
  const amountNgwee =
    typeof root.amountNgwee === 'number' &&
    Number.isSafeInteger(root.amountNgwee) &&
    root.amountNgwee > 0
      ? root.amountNgwee
      : null;
  if (!amount || amountNgwee === null || !createdAt) return null;

  const currency = asTrimmedString(root.currency);
  if (currency && currency !== 'ZMW') return null;

  const requester = parseParticipant(root.requester);
  if (!requester) return null;

  // Pre-match terminal/searching: never invent a matched Agent from noise.
  const forceNoMatched =
    statusRaw === BA_PEER_CF_REQ_STATUS_SEARCHING ||
    statusRaw === BA_PEER_CF_REQ_STATUS_TIMED_OUT ||
    statusRaw === BA_PEER_CF_REQ_STATUS_NO_AGENT;

  const matchedAgent = forceNoMatched
    ? null
    : parseParticipant(root.matchedAgent);

  // Receipt: only for completed when server returns a valid receipt.
  // Never present matched/in_progress as completed via a malformed receipt.
  let receipt: BaPeerCashFloatReceiptView | null = null;
  let receiptNote: typeof BA_PEER_CF_REQ_RECEIPT_NOTE | null = null;
  if (statusRaw === BA_PEER_CF_REQ_STATUS_COMPLETED) {
    receipt = parseReceipt(root.receipt);
    if (receipt) receiptNote = BA_PEER_CF_REQ_RECEIPT_NOTE;
  }

  const vendorTypeRaw = readNullableString(root.vendorType);
  const vendorType =
    vendorTypeRaw && isVendorType(vendorTypeRaw) ? vendorTypeRaw : null;

  const isCancelled = statusRaw === BA_PEER_CF_REQ_STATUS_CANCELLED;

  return {
    requestId,
    status: statusRaw,
    requestType: requestTypeRaw,
    amount,
    amountNgwee,
    currency: 'ZMW',
    vendorType,
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
    requester,
    matchedAgent,
    createdAt,
    matchedAt: readNullableString(root.matchedAt),
    inProgressAt: readNullableString(root.inProgressAt),
    completedAt: readNullableString(root.completedAt),
    timedOutAt: readNullableString(root.timedOutAt),
    cancelledAt: isCancelled ? readNullableString(root.cancelledAt) : null,
    cancellationReason: isCancelled
      ? readNullableString(root.cancellationReason)
      : null,
    cancelledByPublicAgentId: isCancelled
      ? readNullableString(root.cancelledByPublicAgentId)
      : null,
    noAgentAvailableAt: readNullableString(root.noAgentAvailableAt),
    receipt,
    receiptNote,
  };
}

export function parseListBusinessAdminPeerCashFloatRequestsResponse(
  data: unknown
): ListBusinessAdminPeerCashFloatRequestsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.requests)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminPeerCashFloatRequests response.',
    } satisfies BusinessAdminPeerCashFloatError;
  }
  const requests: BusinessAdminPeerCashFloatRequestView[] = [];
  for (const item of root.requests) {
    const mapped = parseBusinessAdminPeerCashFloatRequestView(item);
    if (mapped) requests.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { requests, nextPageToken };
}

export function parseGetBusinessAdminPeerCashFloatRequestResponse(
  data: unknown
): GetBusinessAdminPeerCashFloatRequestResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminPeerCashFloatRequest response.',
    } satisfies BusinessAdminPeerCashFloatError;
  }
  const request = parseBusinessAdminPeerCashFloatRequestView(root.request);
  if (!request) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminPeerCashFloatRequest response.',
    } satisfies BusinessAdminPeerCashFloatError;
  }
  return { request };
}

export function baPeerCashFloatStatusLabel(
  status: BaPeerCashFloatRequestStatus
): string {
  switch (status) {
    case BA_PEER_CF_REQ_STATUS_SEARCHING:
      return 'Searching';
    case BA_PEER_CF_REQ_STATUS_MATCHED:
      return 'Matched';
    case BA_PEER_CF_REQ_STATUS_IN_PROGRESS:
      return 'In progress';
    case BA_PEER_CF_REQ_STATUS_COMPLETED:
      return 'Completed';
    case BA_PEER_CF_REQ_STATUS_TIMED_OUT:
      return 'Timed out';
    case BA_PEER_CF_REQ_STATUS_CANCELLED:
      return 'Cancelled';
    case BA_PEER_CF_REQ_STATUS_NO_AGENT:
      return 'No Agent available';
    default:
      return status;
  }
}

export function baPeerCashFloatRequestTypeLabel(
  type: BaPeerCashFloatRequestType
): string {
  return type === 'cash' ? 'Cash' : 'Float';
}

export function formatBaPeerCashFloatAgent(
  participant: Pick<
    BaPeerCashFloatParticipantView,
    'displayName' | 'publicAgentId'
  > | null
): string {
  if (!participant) return 'Unavailable';
  return participant.displayName?.trim() || participant.publicAgentId;
}

export function formatBaPeerCashFloatPlacement(
  participant: BaPeerCashFloatParticipantView | null
): string {
  if (!participant) return '—';
  const parts: string[] = [];
  if (participant.storeName?.trim()) parts.push(participant.storeName.trim());
  else if (participant.storeId?.trim()) parts.push(participant.storeId.trim());
  if (participant.boothName?.trim()) parts.push(participant.boothName.trim());
  else if (participant.boothId?.trim()) parts.push(participant.boothId.trim());
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export function formatBaPeerCashFloatAmount(request: {
  amount: string;
  currency: 'ZMW';
}): string {
  return `${request.currency} ${request.amount}`;
}

export const LIVE_BA_PEER_CF_REQ_SCOPE_LABEL = 'Requests from your business.';

export const LIVE_BA_PEER_CF_REQ_SCOPE_NOTE =
  'Requests from your business. A matched Agent from this business on a request created under another business does not appear here.';

export const LIVE_BA_PEER_CF_REQ_RECEIPT_NOTE = BA_PEER_CF_REQ_RECEIPT_NOTE;

export const LIVE_BA_PEER_CF_REQ_READ_ONLY_NOTE =
  'Read-only monitoring — no match, dispatch, offer, cancel, receipt, force-complete, transfer, chat, export, or payout actions.';

export const LIVE_BA_PEER_CF_REQ_PRE_MATCH_NOTE =
  'Before match, the matched Agent is unavailable — an identity is never invented.';
