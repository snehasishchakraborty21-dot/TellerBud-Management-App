import {
  formatOwnerCashFloatTxnAgent,
  formatOwnerCashFloatTxnAmount,
  formatOwnerCashFloatTxnCompletedAt,
  formatOwnerCashFloatTxnPlacement,
  isOwnerCashFloatTxnRouteRef,
  ownerCashFloatTxnFulfilmentMethodLabel,
  ownerCashFloatTxnRequestTypeLabel,
  ownerCashFloatTxnUiStatusLabel,
  parseBusinessOwnerCompletedCashFloatTransactionView,
  resolveOwnerCashFloatTxnRequestId,
} from './businessOwnerCashFloatTransactions';
import type {
  AdminCashFloatTxnError,
  AdminCashFloatTxnErrorKind,
  AdminCompletedCashFloatTransactionView,
  GetAdminCompletedCashFloatTransactionResponse,
  ListAdminCompletedCashFloatTransactionsResponse,
} from '../types/adminCashFloatTransactions';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_CF_TXN_RECEIPT_NOTE,
  ADMIN_CF_TXN_STATUS_DESCRIPTION,
} from '../types/adminCashFloatTransactions';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function adminCashFloatTxnErrorMessage(
  kind: AdminCashFloatTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Super Admin to view completed Owner Cash/Float transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Owner Cash/Float transactions.';
    case 'business_not_found':
      return 'Business not found.';
    case 'not_found':
      return 'Owner Cash/Float transaction was not found.';
    case 'invalid_argument':
      return 'Invalid completed Owner Cash/Float request.';
    case 'failed_precondition':
      return 'Completed Owner Cash/Float cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Completed Owner Cash/Float is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load completed Owner Cash/Float right now. Please try again.';
  }
}

export function mapAdminCashFloatTxnError(
  err: unknown
): AdminCashFloatTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminCashFloatTxnError).message === 'string'
  ) {
    return err as AdminCashFloatTxnError;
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
  const trimmedServer = messageFromServer.trim();

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminCashFloatTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminCashFloatTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (
    /business not found/i.test(trimmedServer) ||
    (normalized === 'not-found' && /business/i.test(trimmedServer))
  ) {
    return {
      kind: 'business_not_found',
      message:
        trimmedServer || adminCashFloatTxnErrorMessage('business_not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(trimmedServer)) {
    return {
      kind: 'not_found',
      message: trimmedServer || adminCashFloatTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        trimmedServer || adminCashFloatTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        trimmedServer ||
        adminCashFloatTxnErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(trimmedServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: adminCashFloatTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminCashFloatTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseAdminCompletedCashFloatTransactionView(
  value: unknown
): AdminCompletedCashFloatTransactionView | null {
  return parseBusinessOwnerCompletedCashFloatTransactionView(value);
}

export function parseListAdminCompletedCashFloatTransactionsResponse(
  data: unknown
): ListAdminCompletedCashFloatTransactionsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.transactions)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminCompletedCashFloatTransactions response.',
    } satisfies AdminCashFloatTxnError;
  }
  const transactions: AdminCompletedCashFloatTransactionView[] = [];
  for (const item of root.transactions) {
    const mapped = parseAdminCompletedCashFloatTransactionView(item);
    if (mapped) transactions.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { transactions, nextPageToken };
}

export function parseGetAdminCompletedCashFloatTransactionResponse(
  data: unknown
): GetAdminCompletedCashFloatTransactionResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCompletedCashFloatTransaction response.',
    } satisfies AdminCashFloatTxnError;
  }
  const transaction = parseAdminCompletedCashFloatTransactionView(
    root.transaction
  );
  if (!transaction) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCompletedCashFloatTransaction response.',
    } satisfies AdminCashFloatTxnError;
  }
  return { transaction };
}

export function assertAdminCashFloatBusinessId(businessId: string): string {
  const id = businessId.trim();
  if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies AdminCashFloatTxnError;
  }
  return id;
}

export function resolveAdminCashFloatTxnRequestId(
  routeParam: string | null | undefined
): string | null {
  return resolveOwnerCashFloatTxnRequestId(routeParam);
}

export function isAdminCashFloatTxnRouteRef(
  routeParam: string | null | undefined
): boolean {
  return isOwnerCashFloatTxnRouteRef(routeParam);
}

export const formatAdminCashFloatTxnAmount = formatOwnerCashFloatTxnAmount;
export const formatAdminCashFloatTxnAgent = formatOwnerCashFloatTxnAgent;
export const formatAdminCashFloatTxnPlacement =
  formatOwnerCashFloatTxnPlacement;
export const formatAdminCashFloatTxnCompletedAt =
  formatOwnerCashFloatTxnCompletedAt;
export const adminCashFloatTxnRequestTypeLabel =
  ownerCashFloatTxnRequestTypeLabel;
export const adminCashFloatTxnFulfilmentMethodLabel =
  ownerCashFloatTxnFulfilmentMethodLabel;
export const adminCashFloatTxnUiStatusLabel = ownerCashFloatTxnUiStatusLabel;

export const LIVE_ADMIN_CF_TXN_SCOPE_LABEL =
  'Completed Owner→Agent Cash/Float for the selected Business';

export const LIVE_ADMIN_CF_TXN_SCOPE_NOTE =
  'Completed Owner→Agent Cash/Float for the selected Business. Scope uses the explicit businessId from the live directory — never an Owner session or Agent employment inference.';

export const LIVE_ADMIN_CF_TXN_BUSINESS_GATE_NOTE =
  'Select a Business from the live directory before loading completed Owner Cash/Float. Demo businesses are never used.';

export const LIVE_ADMIN_CF_TXN_STATUS_NOTE = ADMIN_CF_TXN_STATUS_DESCRIPTION;

export const LIVE_ADMIN_CF_TXN_RECEIPT_NOTE = ADMIN_CF_TXN_RECEIPT_NOTE;

export const LIVE_ADMIN_CF_TXN_SNAPSHOT_NOTE =
  'Agent, store, and booth values are frozen public facts when present. Missing optional fields are omitted — they are not invented from live roster data.';

export const LIVE_ADMIN_CF_TXN_EVENTS_NOTE =
  'Owner fulfilment and Agent full-amount receipt are separate events with their own server timestamps.';
