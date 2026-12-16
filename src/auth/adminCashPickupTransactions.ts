import {
  formatOwnerCashPickupTxnAgent,
  formatOwnerCashPickupTxnAmount,
  formatOwnerCashPickupTxnAssignmentSnapshot,
  formatOwnerCashPickupTxnCompletedAt,
  ownerCashPickupTxnTransactionTypeLabel,
  ownerCashPickupTxnUiStatusLabel,
  parseBusinessOwnerCashPickupTransactionView,
} from './businessOwnerCashPickupTransactions';
import type {
  AdminCashPickupTxnError,
  AdminCashPickupTxnErrorKind,
  AdminCompletedCashPickupTransactionView,
  GetAdminCompletedCashPickupTransactionResponse,
  ListAdminCompletedCashPickupTransactionsResponse,
} from '../types/adminCashPickupTransactions';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_CP_TXN_FEE_FIELDS_NOTE,
  ADMIN_CP_TXN_STATUS_DESCRIPTION,
} from '../types/adminCashPickupTransactions';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function adminCashPickupTxnErrorMessage(
  kind: AdminCashPickupTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Super Admin to view completed Cash Pickup transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Cash Pickup transactions.';
    case 'business_not_found':
      return 'Business not found.';
    case 'not_found':
      return 'Cash Pickup transaction was not found.';
    case 'invalid_argument':
      return 'Invalid completed Cash Pickup transaction request.';
    case 'failed_precondition':
      return 'Completed Cash Pickup cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Completed Cash Pickup is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load completed Cash Pickup right now. Please try again.';
  }
}

export function mapAdminCashPickupTxnError(err: unknown): AdminCashPickupTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminCashPickupTxnError).message === 'string'
  ) {
    return err as AdminCashPickupTxnError;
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
      message: adminCashPickupTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminCashPickupTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (
    /business not found/i.test(trimmedServer) ||
    (normalized === 'not-found' && /business/i.test(trimmedServer))
  ) {
    return {
      kind: 'business_not_found',
      message: trimmedServer || adminCashPickupTxnErrorMessage('business_not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(trimmedServer)) {
    return {
      kind: 'not_found',
      message:
        trimmedServer || adminCashPickupTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        trimmedServer || adminCashPickupTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        trimmedServer ||
        adminCashPickupTxnErrorMessage('failed_precondition'),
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
      message: adminCashPickupTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminCashPickupTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseAdminCompletedCashPickupTransactionView(
  value: unknown
): AdminCompletedCashPickupTransactionView | null {
  return parseBusinessOwnerCashPickupTransactionView(value);
}

export function parseListAdminCompletedCashPickupTransactionsResponse(
  data: unknown
): ListAdminCompletedCashPickupTransactionsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.transactions)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminCompletedCashPickupTransactions response.',
    } satisfies AdminCashPickupTxnError;
  }
  const transactions: AdminCompletedCashPickupTransactionView[] = [];
  for (const item of root.transactions) {
    const mapped = parseAdminCompletedCashPickupTransactionView(item);
    if (mapped) transactions.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { transactions, nextPageToken };
}

export function parseGetAdminCompletedCashPickupTransactionResponse(
  data: unknown
): GetAdminCompletedCashPickupTransactionResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCompletedCashPickupTransaction response.',
    } satisfies AdminCashPickupTxnError;
  }
  const transaction = parseAdminCompletedCashPickupTransactionView(
    root.transaction
  );
  if (!transaction) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCompletedCashPickupTransaction response.',
    } satisfies AdminCashPickupTxnError;
  }
  return { transaction };
}

export function assertAdminCashPickupBusinessId(businessId: string): string {
  const id = businessId.trim();
  if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies AdminCashPickupTxnError;
  }
  return id;
}

export function resolveAdminCashPickupTxnRequestId(
  routeParam: string | null | undefined
): string | null {
  const raw = (routeParam || '').trim();
  if (!raw) return null;
  const prefix = 'cash_pickup:';
  if (raw.startsWith(prefix)) {
    const id = raw.slice(prefix.length).trim();
    return id || null;
  }
  return raw;
}

export const formatAdminCashPickupTxnAmount = formatOwnerCashPickupTxnAmount;
export const formatAdminCashPickupTxnAgent = formatOwnerCashPickupTxnAgent;
export const formatAdminCashPickupTxnAssignmentSnapshot =
  formatOwnerCashPickupTxnAssignmentSnapshot;
export const formatAdminCashPickupTxnCompletedAt =
  formatOwnerCashPickupTxnCompletedAt;
export const adminCashPickupTxnTransactionTypeLabel =
  ownerCashPickupTxnTransactionTypeLabel;
export const adminCashPickupTxnUiStatusLabel = ownerCashPickupTxnUiStatusLabel;

export const LIVE_ADMIN_CP_TXN_SCOPE_LABEL =
  'Completed Cash Pickup for the selected Business';

export const LIVE_ADMIN_CP_TXN_BUSINESS_GATE_NOTE =
  'Select a Business from the live directory before loading completed Cash Pickup transactions. Demo businesses are never used.';

export const LIVE_ADMIN_CP_TXN_STATUS_NOTE = ADMIN_CP_TXN_STATUS_DESCRIPTION;

export const LIVE_ADMIN_CP_TXN_FEE_NOTE = ADMIN_CP_TXN_FEE_FIELDS_NOTE;

export const LIVE_ADMIN_CP_TXN_SNAPSHOT_NOTE =
  'Business, Agent, store, and booth values are frozen from the assignment snapshot. They are not current roster placement.';

export const LIVE_ADMIN_CP_TXN_OTHER_SOURCES_NOTE =
  'This tab is Completed Cash Pickup only. Switch tabs for Completed Agent Liquidity or Completed Owner Cash/Float. Walk-In merge, wallet, and charges are not available in this live Super Admin view.';
