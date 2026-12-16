import { formatWithdrawalDate } from '../utils/formatters';
import type {
  BusinessOwnerCashFloatTxnError,
  BusinessOwnerCashFloatTxnErrorKind,
  BusinessOwnerCompletedCashFloatTransactionView,
  GetBusinessOwnerCompletedCashFloatTransactionResponse,
  ListBusinessOwnerCompletedCashFloatTransactionsResponse,
  OwnerCashFloatTxnFulfilmentMethod,
  OwnerCashFloatTxnRequestType,
  OwnerCashFloatTxnVendorType,
  OwnerCompletedCashFloatAgentView,
  OwnerCompletedCashFloatFulfilmentView,
  OwnerCompletedCashFloatReceiptView,
} from '../types/businessOwnerCashFloatTransactions';
import {
  OWNER_CF_TXN_FULFILMENT_METHODS,
  OWNER_CF_TXN_METHOD_MANUAL_FLOAT,
  OWNER_CF_TXN_METHOD_PHYSICAL,
  OWNER_CF_TXN_RECEIPT_NOTE,
  OWNER_CF_TXN_REQUEST_ID_PATTERN,
  OWNER_CF_TXN_REQUEST_TYPES,
  OWNER_CF_TXN_SOURCE,
  OWNER_CF_TXN_STATUS_COMPLETED,
  OWNER_CF_TXN_STATUS_DESCRIPTION,
  OWNER_CF_TXN_TYPE_CASH,
  OWNER_CF_TXN_TYPE_FLOAT,
  OWNER_CF_TXN_UI_STATUS,
} from '../types/businessOwnerCashFloatTransactions';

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

function isRequestType(value: string): value is OwnerCashFloatTxnRequestType {
  return (OWNER_CF_TXN_REQUEST_TYPES as readonly string[]).includes(value);
}

function isFulfilmentMethod(
  value: string
): value is OwnerCashFloatTxnFulfilmentMethod {
  return (OWNER_CF_TXN_FULFILMENT_METHODS as readonly string[]).includes(value);
}

function isVendorType(value: string): value is OwnerCashFloatTxnVendorType {
  return value === 'mno' || value === 'bank';
}

function parseOptionalVendorType(
  value: unknown
): OwnerCashFloatTxnVendorType | null {
  const raw = asTrimmedString(value);
  if (!raw) return null;
  return isVendorType(raw) ? raw : null;
}

export function businessOwnerCashFloatTxnErrorMessage(
  kind: BusinessOwnerCashFloatTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view completed Owner Cash/Float transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Owner Cash/Float for this Business.';
    case 'not_found':
      return 'Owner Cash/Float transaction was not found.';
    case 'invalid_argument':
      return 'Invalid completed Owner Cash/Float transaction request.';
    case 'failed_precondition':
      return 'Completed Owner Cash/Float cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Completed Owner Cash/Float is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load completed Owner Cash/Float right now. Please try again.';
  }
}

export function mapBusinessOwnerCashFloatTxnError(
  err: unknown
): BusinessOwnerCashFloatTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerCashFloatTxnError).message === 'string'
  ) {
    return err as BusinessOwnerCashFloatTxnError;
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
      message: businessOwnerCashFloatTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerCashFloatTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message:
        messageFromServer.trim() ||
        businessOwnerCashFloatTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerCashFloatTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        messageFromServer.trim() ||
        businessOwnerCashFloatTxnErrorMessage('failed_precondition'),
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
      message: businessOwnerCashFloatTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerCashFloatTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseAgent(value: unknown): OwnerCompletedCashFloatAgentView | null {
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
    servicePointName: readNullableString(root.servicePointName),
  };
}

function parsePositiveAmountNgwee(value: unknown): number | null {
  return typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0
    ? value
    : null;
}

function parseFulfilment(
  value: unknown
): OwnerCompletedCashFloatFulfilmentView | null {
  const root = asRecord(value);
  if (!root) return null;
  if (root.deliveredFullAmount !== true) return null;

  const requestTypeRaw = asTrimmedString(root.requestType);
  if (!isRequestType(requestTypeRaw)) return null;
  const methodRaw = asTrimmedString(root.method);
  if (!isFulfilmentMethod(methodRaw)) return null;

  const amount = asTrimmedString(root.amount);
  const reportedAt = asTrimmedString(root.reportedAt);
  const reportedByOwnerId = asTrimmedString(root.reportedByOwnerId);
  if (!amount || !reportedAt || !reportedByOwnerId) return null;

  const amountNgwee = parsePositiveAmountNgwee(root.amountNgwee);
  if (amountNgwee === null) return null;
  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  return {
    deliveredFullAmount: true,
    amount,
    amountNgwee,
    currency: 'ZMW',
    requestType: requestTypeRaw,
    method: methodRaw,
    manualReference: readNullableString(root.manualReference),
    reportedAt,
    reportedByOwnerId,
    vendorType: parseOptionalVendorType(root.vendorType),
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
  };
}

function parseReceipt(
  value: unknown
): OwnerCompletedCashFloatReceiptView | null {
  const root = asRecord(value);
  if (!root) return null;
  if (root.receivedFullAmount !== true) return null;

  const requestTypeRaw = asTrimmedString(root.requestType);
  if (!isRequestType(requestTypeRaw)) return null;

  const amount = asTrimmedString(root.amount);
  const confirmedAt = asTrimmedString(root.confirmedAt);
  const confirmedByPublicAgentId = asTrimmedString(
    root.confirmedByPublicAgentId
  );
  if (!amount || !confirmedAt || !confirmedByPublicAgentId) return null;

  const amountNgwee = parsePositiveAmountNgwee(root.amountNgwee);
  if (amountNgwee === null) return null;
  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  return {
    receivedFullAmount: true,
    amount,
    amountNgwee,
    currency: 'ZMW',
    requestType: requestTypeRaw,
    confirmedAt,
    confirmedByPublicAgentId,
    vendorType: parseOptionalVendorType(root.vendorType),
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
  };
}

export function parseBusinessOwnerCompletedCashFloatTransactionView(
  value: unknown
): BusinessOwnerCompletedCashFloatTransactionView | null {
  const root = asRecord(value);
  if (!root) return null;

  const requestId = asTrimmedString(root.requestId);
  if (!OWNER_CF_TXN_REQUEST_ID_PATTERN.test(requestId)) return null;

  const transactionId = asTrimmedString(root.transactionId);
  const expectedId = `${OWNER_CF_TXN_SOURCE}:${requestId}`;
  if (!transactionId || transactionId !== expectedId) return null;

  if (asTrimmedString(root.source) !== OWNER_CF_TXN_SOURCE) return null;
  // Exclude approved / owner_fulfilled / searching — completed only.
  if (asTrimmedString(root.status) !== OWNER_CF_TXN_STATUS_COMPLETED) {
    return null;
  }

  const requestTypeRaw = asTrimmedString(root.requestType);
  if (!isRequestType(requestTypeRaw)) return null;

  const amount = asTrimmedString(root.amount);
  const completedAt = asTrimmedString(root.completedAt);
  if (!amount || !completedAt) return null;

  const amountNgwee = parsePositiveAmountNgwee(root.amountNgwee);
  if (amountNgwee === null) return null;
  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  const agent = parseAgent(root.agent);
  const ownerFulfilment = parseFulfilment(root.ownerFulfilment);
  const agentReceipt = parseReceipt(root.agentReceipt);
  if (!agent || !ownerFulfilment || !agentReceipt) return null;

  return {
    transactionId,
    requestId,
    source: OWNER_CF_TXN_SOURCE,
    status: OWNER_CF_TXN_STATUS_COMPLETED,
    requestType: requestTypeRaw,
    amount,
    amountNgwee,
    currency: 'ZMW',
    completedAt,
    vendorType: parseOptionalVendorType(root.vendorType),
    vendorName: readNullableString(root.vendorName),
    vendorCode: readNullableString(root.vendorCode),
    agent,
    ownerFulfilment,
    agentReceipt,
    receiptNote: OWNER_CF_TXN_RECEIPT_NOTE,
  };
}

export function parseListBusinessOwnerCompletedCashFloatTransactionsResponse(
  data: unknown
): ListBusinessOwnerCompletedCashFloatTransactionsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.transactions)) {
    throw {
      kind: 'invalid_argument',
      message:
        'Invalid listBusinessOwnerCompletedCashFloatTransactions response.',
    } satisfies BusinessOwnerCashFloatTxnError;
  }
  const transactions: BusinessOwnerCompletedCashFloatTransactionView[] = [];
  for (const item of root.transactions) {
    const mapped = parseBusinessOwnerCompletedCashFloatTransactionView(item);
    if (mapped) transactions.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { transactions, nextPageToken };
}

export function parseGetBusinessOwnerCompletedCashFloatTransactionResponse(
  data: unknown
): GetBusinessOwnerCompletedCashFloatTransactionResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message:
        'Invalid getBusinessOwnerCompletedCashFloatTransaction response.',
    } satisfies BusinessOwnerCashFloatTxnError;
  }
  const transaction = parseBusinessOwnerCompletedCashFloatTransactionView(
    root.transaction
  );
  if (!transaction) {
    throw {
      kind: 'invalid_argument',
      message:
        'Invalid getBusinessOwnerCompletedCashFloatTransaction response.',
    } satisfies BusinessOwnerCashFloatTxnError;
  }
  return { transaction };
}

export function resolveOwnerCashFloatTxnRequestId(
  routeParam: string | null | undefined
): string | null {
  const raw = (routeParam || '').trim();
  if (!raw) return null;
  const prefix = `${OWNER_CF_TXN_SOURCE}:`;
  const id = raw.startsWith(prefix) ? raw.slice(prefix.length).trim() : raw;
  if (!OWNER_CF_TXN_REQUEST_ID_PATTERN.test(id)) return null;
  return id;
}

export function isOwnerCashFloatTxnRouteRef(
  routeParam: string | null | undefined
): boolean {
  return resolveOwnerCashFloatTxnRequestId(routeParam) !== null;
}

export function ownerCashFloatTxnRequestTypeLabel(
  type: OwnerCashFloatTxnRequestType
): string {
  switch (type) {
    case OWNER_CF_TXN_TYPE_CASH:
      return 'Cash';
    case OWNER_CF_TXN_TYPE_FLOAT:
      return 'Float';
    default:
      return type;
  }
}

export function ownerCashFloatTxnFulfilmentMethodLabel(
  method: OwnerCashFloatTxnFulfilmentMethod
): string {
  switch (method) {
    case OWNER_CF_TXN_METHOD_PHYSICAL:
      return 'Physical cash handover';
    case OWNER_CF_TXN_METHOD_MANUAL_FLOAT:
      return 'Manual float transfer';
    default:
      return method;
  }
}

export function ownerCashFloatTxnUiStatusLabel(): string {
  return OWNER_CF_TXN_UI_STATUS;
}

export function formatOwnerCashFloatTxnAmount(
  txn: Pick<
    BusinessOwnerCompletedCashFloatTransactionView,
    'amount' | 'currency'
  >
): string {
  return `${txn.currency} ${txn.amount}`;
}

export function formatOwnerCashFloatTxnAgent(
  agent: Pick<OwnerCompletedCashFloatAgentView, 'displayName' | 'publicAgentId'>
): string {
  return agent.displayName?.trim() || agent.publicAgentId;
}

/** Placement from saved names/ids; omit missing optional fields. */
export function formatOwnerCashFloatTxnPlacement(
  agent: OwnerCompletedCashFloatAgentView
): string {
  const parts: string[] = [];
  if (agent.storeName?.trim()) parts.push(agent.storeName.trim());
  else if (agent.storeId?.trim()) parts.push(agent.storeId.trim());
  if (agent.boothName?.trim()) parts.push(agent.boothName.trim());
  else if (agent.boothId?.trim()) parts.push(agent.boothId.trim());
  if (agent.servicePointName?.trim()) parts.push(agent.servicePointName.trim());
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export function formatOwnerCashFloatTxnCompletedAt(iso: string): string {
  const trimmed = iso.trim();
  if (!trimmed) return '—';
  return formatWithdrawalDate(trimmed);
}

export const LIVE_OWNER_CF_TXN_SCOPE_LABEL =
  'Completed Owner→Agent Cash/Float for your Business';

export const LIVE_OWNER_CF_TXN_STATUS_NOTE = OWNER_CF_TXN_STATUS_DESCRIPTION;

export const LIVE_OWNER_CF_TXN_RECEIPT_NOTE = OWNER_CF_TXN_RECEIPT_NOTE;

export const LIVE_OWNER_CF_TXN_SNAPSHOT_NOTE =
  'Agent, store, and booth values are frozen public facts when present. Missing optional fields are omitted — they are not invented.';

export const LIVE_OWNER_CF_TXN_EVENTS_NOTE =
  'Owner fulfilment and Agent full-amount receipt are separate events with their own server timestamps.';
