import { formatWithdrawalDate } from '../utils/formatters';
import type {
  BusinessOwnerCashPickupTxnError,
  BusinessOwnerCashPickupTxnErrorKind,
  BusinessOwnerCashPickupTransactionAssignedView,
  BusinessOwnerCashPickupTransactionView,
  GetBusinessOwnerCashPickupTransactionResponse,
  ListBusinessOwnerCashPickupTransactionsResponse,
  OwnerCashPickupTxnTransactionType,
  OwnerCashPickupTxnVendorType,
} from '../types/businessOwnerCashPickupTransactions';
import {
  OWNER_CP_TXN_FEE_FIELDS_NOTE,
  OWNER_CP_TXN_SERVICE_TYPE,
  OWNER_CP_TXN_SOURCE,
  OWNER_CP_TXN_STATUS_COMPLETED,
  OWNER_CP_TXN_STATUS_DESCRIPTION,
  OWNER_CP_TXN_TRANSACTION_TYPES,
  OWNER_CP_TXN_TX_DEPOSIT,
  OWNER_CP_TXN_TX_PURCHASE,
  OWNER_CP_TXN_TX_WITHDRAWAL,
  OWNER_CP_TXN_UI_STATUS,
} from '../types/businessOwnerCashPickupTransactions';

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

function isTransactionType(
  value: string
): value is OwnerCashPickupTxnTransactionType {
  return (OWNER_CP_TXN_TRANSACTION_TYPES as readonly string[]).includes(value);
}

function isVendorType(value: string): value is OwnerCashPickupTxnVendorType {
  return value === 'mno' || value === 'bank';
}

export function businessOwnerCashPickupTxnErrorMessage(
  kind: BusinessOwnerCashPickupTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view completed Cash Pickup transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Cash Pickup transactions for this Business.';
    case 'not_found':
      return 'Cash Pickup transaction was not found.';
    case 'invalid_argument':
      return 'Invalid completed Cash Pickup transaction request.';
    case 'failed_precondition':
      return 'Completed Cash Pickup transactions cannot be loaded in their current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Completed Cash Pickup transactions are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load completed Cash Pickup transactions right now. Please try again.';
  }
}

export function mapBusinessOwnerCashPickupTxnError(
  err: unknown
): BusinessOwnerCashPickupTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerCashPickupTxnError).message === 'string'
  ) {
    return err as BusinessOwnerCashPickupTxnError;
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
      message: businessOwnerCashPickupTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerCashPickupTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message:
        messageFromServer.trim() ||
        businessOwnerCashPickupTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerCashPickupTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        messageFromServer.trim() ||
        businessOwnerCashPickupTxnErrorMessage('failed_precondition'),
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
      message: businessOwnerCashPickupTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerCashPickupTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseAssigned(
  value: unknown
): BusinessOwnerCashPickupTransactionAssignedView | null {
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

export function parseBusinessOwnerCashPickupTransactionView(
  value: unknown
): BusinessOwnerCashPickupTransactionView | null {
  const root = asRecord(value);
  if (!root) return null;

  const requestId = asTrimmedString(root.requestId);
  if (!requestId) return null;

  const transactionId = asTrimmedString(root.transactionId);
  const expectedId = `${OWNER_CP_TXN_SOURCE}:${requestId}`;
  if (!transactionId || transactionId !== expectedId) return null;

  if (asTrimmedString(root.source) !== OWNER_CP_TXN_SOURCE) return null;
  if (asTrimmedString(root.serviceType) !== OWNER_CP_TXN_SERVICE_TYPE) {
    return null;
  }
  if (asTrimmedString(root.status) !== OWNER_CP_TXN_STATUS_COMPLETED) {
    return null;
  }

  const transactionTypeRaw = asTrimmedString(root.transactionType);
  if (!isTransactionType(transactionTypeRaw)) return null;

  const vendorTypeRaw = asTrimmedString(root.vendorType);
  if (!isVendorType(vendorTypeRaw)) return null;

  const vendorName = asTrimmedString(root.vendorName);
  const vendorCode = asTrimmedString(root.vendorCode);
  const amount = asTrimmedString(root.amount);
  const completedAt = asTrimmedString(root.completedAt);
  if (!vendorName || !vendorCode || !amount || !completedAt) return null;

  const amountNgwee =
    typeof root.amountNgwee === 'number' &&
    Number.isSafeInteger(root.amountNgwee) &&
    root.amountNgwee >= 0
      ? root.amountNgwee
      : null;
  if (amountNgwee === null) return null;

  if (asTrimmedString(root.currency) !== 'ZMW') return null;

  const assigned = parseAssigned(root.assigned);
  if (!assigned) return null;

  const reservationFee =
    root.reservationFee === null || root.reservationFee === undefined
      ? null
      : asTrimmedString(root.reservationFee) || null;
  const agentVisibleShare =
    root.agentVisibleShare === null || root.agentVisibleShare === undefined
      ? null
      : asTrimmedString(root.agentVisibleShare) || null;

  // Always surface the server honesty note — never invent earnings wording.
  return {
    transactionId,
    requestId,
    source: OWNER_CP_TXN_SOURCE,
    serviceType: OWNER_CP_TXN_SERVICE_TYPE,
    status: OWNER_CP_TXN_STATUS_COMPLETED,
    transactionType: transactionTypeRaw,
    vendorType: vendorTypeRaw,
    vendorName,
    vendorCode,
    amountNgwee,
    amount,
    currency: 'ZMW',
    completedAt,
    assigned,
    reservationFee,
    agentVisibleShare,
    feeFieldsNote: OWNER_CP_TXN_FEE_FIELDS_NOTE,
  };
}

export function parseListBusinessOwnerCashPickupTransactionsResponse(
  data: unknown
): ListBusinessOwnerCashPickupTransactionsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.transactions)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerCashPickupTransactions response.',
    } satisfies BusinessOwnerCashPickupTxnError;
  }
  const transactions: BusinessOwnerCashPickupTransactionView[] = [];
  for (const item of root.transactions) {
    const mapped = parseBusinessOwnerCashPickupTransactionView(item);
    if (mapped) transactions.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { transactions, nextPageToken };
}

export function parseGetBusinessOwnerCashPickupTransactionResponse(
  data: unknown
): GetBusinessOwnerCashPickupTransactionResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerCashPickupTransaction response.',
    } satisfies BusinessOwnerCashPickupTxnError;
  }
  const transaction = parseBusinessOwnerCashPickupTransactionView(
    root.transaction
  );
  if (!transaction) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerCashPickupTransaction response.',
    } satisfies BusinessOwnerCashPickupTxnError;
  }
  return { transaction };
}

/** Resolve route param to requestId (accepts cash_pickup: prefix). */
export function resolveOwnerCashPickupTxnRequestId(
  routeParam: string | null | undefined
): string | null {
  const raw = (routeParam || '').trim();
  if (!raw) return null;
  const prefix = `${OWNER_CP_TXN_SOURCE}:`;
  if (raw.startsWith(prefix)) {
    const id = raw.slice(prefix.length).trim();
    return id || null;
  }
  return raw;
}

export function ownerCashPickupTxnTransactionTypeLabel(
  type: OwnerCashPickupTxnTransactionType
): string {
  switch (type) {
    case OWNER_CP_TXN_TX_DEPOSIT:
      return 'Deposit';
    case OWNER_CP_TXN_TX_WITHDRAWAL:
      return 'Withdrawal';
    case OWNER_CP_TXN_TX_PURCHASE:
      return 'Purchase';
    default:
      return type;
  }
}

export function ownerCashPickupTxnUiStatusLabel(): string {
  return OWNER_CP_TXN_UI_STATUS;
}

export function formatOwnerCashPickupTxnAmount(
  txn: Pick<BusinessOwnerCashPickupTransactionView, 'amount' | 'currency'>
): string {
  return `${txn.currency} ${txn.amount}`;
}

export function formatOwnerCashPickupTxnAgent(
  assigned: Pick<
    BusinessOwnerCashPickupTransactionAssignedView,
    'agentDisplayName' | 'publicAgentId'
  >
): string {
  return assigned.agentDisplayName?.trim() || assigned.publicAgentId;
}

export function formatOwnerCashPickupTxnAssignmentSnapshot(
  assigned: BusinessOwnerCashPickupTransactionAssignedView
): string {
  const business = assigned.businessName?.trim() || assigned.businessId;
  const store = assigned.storeName?.trim() || assigned.storeId;
  const booth = assigned.boothName?.trim() || assigned.boothId;
  const parts = [business, store, booth];
  if (assigned.servicePointLabel?.trim()) {
    parts.push(assigned.servicePointLabel.trim());
  }
  return parts.join(' · ');
}

export function formatOwnerCashPickupTxnCompletedAt(iso: string): string {
  const trimmed = iso.trim();
  if (!trimmed) return '—';
  return formatWithdrawalDate(trimmed);
}

export const LIVE_OWNER_CP_TXN_SCOPE_LABEL =
  'Completed Cash Pickup transactions for your Business';

export const LIVE_OWNER_CP_TXN_STATUS_NOTE = OWNER_CP_TXN_STATUS_DESCRIPTION;

export const LIVE_OWNER_CP_TXN_FEE_NOTE = OWNER_CP_TXN_FEE_FIELDS_NOTE;

export const LIVE_OWNER_CP_TXN_SNAPSHOT_NOTE =
  'Agent, business, store, and booth values are frozen from the assignment snapshot at accept time. They are not current roster placement.';

export const LIVE_OWNER_CP_TXN_OTHER_CATEGORIES_NOTE =
  'This tab is Completed Cash Pickup only. Switch tabs for Completed Agent Liquidity or Completed Owner Cash/Float. Recorded Walk-In stays on its own page. Wallet, charges, and in-progress request queues are not merged here.';
