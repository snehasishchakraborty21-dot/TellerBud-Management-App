import { formatWithdrawalDate } from '../utils/formatters';
import type {
  BusinessOwnerCompletedPeerCashFloatView,
  BusinessOwnerPeerCashFloatTxnError,
  BusinessOwnerPeerCashFloatTxnErrorKind,
  GetBusinessOwnerCompletedPeerCashFloatResponse,
  ListBusinessOwnerCompletedPeerCashFloatResponse,
  OwnerPeerCashFloatParticipantView,
  OwnerPeerCashFloatReceiptView,
  OwnerPeerCashFloatRequestType,
  OwnerPeerCashFloatVendorType,
} from '../types/businessOwnerPeerCashFloatTransactions';
import {
  OWNER_PEER_CF_RECEIPT_NOTE,
  OWNER_PEER_CF_REQUEST_ID_PATTERN,
  OWNER_PEER_CF_REQUEST_TYPES,
  OWNER_PEER_CF_SOURCE,
  OWNER_PEER_CF_STATUS_COMPLETED,
  OWNER_PEER_CF_STATUS_DESCRIPTION,
  OWNER_PEER_CF_TYPE_CASH,
  OWNER_PEER_CF_TYPE_FLOAT,
  OWNER_PEER_CF_UI_STATUS,
} from '../types/businessOwnerPeerCashFloatTransactions';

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

function isRequestType(value: string): value is OwnerPeerCashFloatRequestType {
  return (OWNER_PEER_CF_REQUEST_TYPES as readonly string[]).includes(value);
}

function isVendorType(value: string): value is OwnerPeerCashFloatVendorType {
  return value === 'mno' || value === 'bank';
}

export function businessOwnerPeerCashFloatTxnErrorMessage(
  kind: BusinessOwnerPeerCashFloatTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view completed Agent Liquidity transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Agent Liquidity for this Business.';
    case 'not_found':
      return 'Peer Cash/Float transaction was not found.';
    case 'invalid_argument':
      return 'Invalid completed Agent Liquidity request.';
    case 'failed_precondition':
      return 'Completed Agent Liquidity cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Completed Agent Liquidity is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load completed Agent Liquidity right now. Please try again.';
  }
}

export function mapBusinessOwnerPeerCashFloatTxnError(
  err: unknown
): BusinessOwnerPeerCashFloatTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerPeerCashFloatTxnError).message === 'string'
  ) {
    return err as BusinessOwnerPeerCashFloatTxnError;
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
      message: businessOwnerPeerCashFloatTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerPeerCashFloatTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message:
        messageFromServer.trim() ||
        businessOwnerPeerCashFloatTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerPeerCashFloatTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        messageFromServer.trim() ||
        businessOwnerPeerCashFloatTxnErrorMessage('failed_precondition'),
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
      message: businessOwnerPeerCashFloatTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerPeerCashFloatTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseParticipant(
  value: unknown
): OwnerPeerCashFloatParticipantView | null {
  const root = asRecord(value);
  if (!root) return null;
  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!publicAgentId) return null;

  // Omit invented IDs: keep null storeId/boothId as null (do not coerce).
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

function parseOptionalVendorType(
  value: unknown
): OwnerPeerCashFloatVendorType | null {
  const raw = asTrimmedString(value);
  if (!raw) return null;
  return isVendorType(raw) ? raw : null;
}

function parseReceipt(value: unknown): OwnerPeerCashFloatReceiptView | null {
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
  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  return {
    receivedFullAmount: true,
    amount,
    amountNgwee,
    currency: 'ZMW',
    recordedAt,
    confirmedByPublicAgentId,
    vendorType: parseOptionalVendorType(root.vendorType),
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
  };
}

export function parseBusinessOwnerCompletedPeerCashFloatView(
  value: unknown
): BusinessOwnerCompletedPeerCashFloatView | null {
  const root = asRecord(value);
  if (!root) return null;

  const requestId = asTrimmedString(root.requestId);
  if (!OWNER_PEER_CF_REQUEST_ID_PATTERN.test(requestId)) return null;

  const transactionId = asTrimmedString(root.transactionId);
  const expectedId = `${OWNER_PEER_CF_SOURCE}:${requestId}`;
  if (!transactionId || transactionId !== expectedId) return null;

  if (asTrimmedString(root.source) !== OWNER_PEER_CF_SOURCE) return null;
  if (asTrimmedString(root.status) !== OWNER_PEER_CF_STATUS_COMPLETED) {
    return null;
  }

  const requestTypeRaw = asTrimmedString(root.requestType);
  if (!isRequestType(requestTypeRaw)) return null;

  const amount = asTrimmedString(root.amount);
  const completedAt = asTrimmedString(root.completedAt);
  if (!amount || !completedAt) return null;

  const amountNgwee =
    typeof root.amountNgwee === 'number' &&
    Number.isSafeInteger(root.amountNgwee) &&
    root.amountNgwee > 0
      ? root.amountNgwee
      : null;
  if (amountNgwee === null) return null;
  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  const requester = parseParticipant(root.requester);
  const matchedAgent = parseParticipant(root.matchedAgent);
  const receipt = parseReceipt(root.receipt);
  if (!requester || !matchedAgent || !receipt) return null;

  // Matched storeId/boothId must remain null when server sends null — never invent.
  if (matchedAgent.storeId !== null && matchedAgent.storeId === '') {
    return null;
  }

  return {
    transactionId,
    requestId,
    source: OWNER_PEER_CF_SOURCE,
    status: OWNER_PEER_CF_STATUS_COMPLETED,
    requestType: requestTypeRaw,
    amount,
    amountNgwee,
    currency: 'ZMW',
    completedAt,
    vendorType: parseOptionalVendorType(root.vendorType),
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
    requester,
    matchedAgent,
    receipt,
    receiptNote: OWNER_PEER_CF_RECEIPT_NOTE,
  };
}

export function parseListBusinessOwnerCompletedPeerCashFloatResponse(
  data: unknown
): ListBusinessOwnerCompletedPeerCashFloatResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.transactions)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerCompletedPeerCashFloat response.',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  const transactions: BusinessOwnerCompletedPeerCashFloatView[] = [];
  for (const item of root.transactions) {
    const mapped = parseBusinessOwnerCompletedPeerCashFloatView(item);
    if (mapped) transactions.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { transactions, nextPageToken };
}

export function parseGetBusinessOwnerCompletedPeerCashFloatResponse(
  data: unknown
): GetBusinessOwnerCompletedPeerCashFloatResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerCompletedPeerCashFloat response.',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  const transaction = parseBusinessOwnerCompletedPeerCashFloatView(
    root.transaction
  );
  if (!transaction) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerCompletedPeerCashFloat response.',
    } satisfies BusinessOwnerPeerCashFloatTxnError;
  }
  return { transaction };
}

export function resolveOwnerPeerCashFloatRequestId(
  routeParam: string | null | undefined
): string | null {
  const raw = (routeParam || '').trim();
  if (!raw) return null;
  const prefix = `${OWNER_PEER_CF_SOURCE}:`;
  const id = raw.startsWith(prefix) ? raw.slice(prefix.length).trim() : raw;
  if (!OWNER_PEER_CF_REQUEST_ID_PATTERN.test(id)) return null;
  return id;
}

export function isOwnerPeerCashFloatRouteRef(
  routeParam: string | null | undefined
): boolean {
  return resolveOwnerPeerCashFloatRequestId(routeParam) !== null;
}

export function ownerPeerCashFloatRequestTypeLabel(
  type: OwnerPeerCashFloatRequestType
): string {
  switch (type) {
    case OWNER_PEER_CF_TYPE_CASH:
      return 'Cash';
    case OWNER_PEER_CF_TYPE_FLOAT:
      return 'Float';
    default:
      return type;
  }
}

export function ownerPeerCashFloatUiStatusLabel(): string {
  return OWNER_PEER_CF_UI_STATUS;
}

export function formatOwnerPeerCashFloatAmount(
  txn: Pick<BusinessOwnerCompletedPeerCashFloatView, 'amount' | 'currency'>
): string {
  return `${txn.currency} ${txn.amount}`;
}

export function formatOwnerPeerCashFloatAgent(
  participant: Pick<
    OwnerPeerCashFloatParticipantView,
    'displayName' | 'publicAgentId'
  >
): string {
  return participant.displayName?.trim() || participant.publicAgentId;
}

/**
 * Placement labels from saved names; omit null storeId/boothId rather than
 * inventing identifiers.
 */
export function formatOwnerPeerCashFloatPlacement(
  participant: OwnerPeerCashFloatParticipantView
): string {
  const parts: string[] = [];
  if (participant.storeName?.trim()) {
    parts.push(participant.storeName.trim());
  } else if (participant.storeId?.trim()) {
    parts.push(participant.storeId.trim());
  }
  if (participant.boothName?.trim()) {
    parts.push(participant.boothName.trim());
  } else if (participant.boothId?.trim()) {
    parts.push(participant.boothId.trim());
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export function formatOwnerPeerCashFloatCompletedAt(iso: string): string {
  const trimmed = iso.trim();
  if (!trimmed) return '—';
  return formatWithdrawalDate(trimmed);
}

export const LIVE_OWNER_PEER_CF_SCOPE_LABEL = 'Requests from your business';

export const LIVE_OWNER_PEER_CF_SCOPE_NOTE =
  'Requests from your business. A matched Agent from another business does not give that other Owner access through this view.';

export const LIVE_OWNER_PEER_CF_STATUS_NOTE = OWNER_PEER_CF_STATUS_DESCRIPTION;

export const LIVE_OWNER_PEER_CF_RECEIPT_NOTE = OWNER_PEER_CF_RECEIPT_NOTE;

export const LIVE_OWNER_PEER_CF_SNAPSHOT_NOTE =
  'Requester and matched Agent public identities and available store/booth names are frozen from the request. Null matched store/booth IDs are omitted — they are not invented.';
