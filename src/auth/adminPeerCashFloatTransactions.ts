import {
  formatOwnerPeerCashFloatAgent,
  formatOwnerPeerCashFloatAmount,
  formatOwnerPeerCashFloatCompletedAt,
  formatOwnerPeerCashFloatPlacement,
  isOwnerPeerCashFloatRouteRef,
  ownerPeerCashFloatRequestTypeLabel,
  ownerPeerCashFloatUiStatusLabel,
  parseBusinessOwnerCompletedPeerCashFloatView,
  resolveOwnerPeerCashFloatRequestId,
} from './businessOwnerPeerCashFloatTransactions';
import type {
  AdminCompletedPeerCashFloatView,
  AdminPeerCashFloatTxnError,
  AdminPeerCashFloatTxnErrorKind,
  GetAdminCompletedPeerCashFloatTransactionResponse,
  ListAdminCompletedPeerCashFloatTransactionsResponse,
} from '../types/adminPeerCashFloatTransactions';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_PEER_CF_RECEIPT_NOTE,
  ADMIN_PEER_CF_STATUS_DESCRIPTION,
} from '../types/adminPeerCashFloatTransactions';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function adminPeerCashFloatTxnErrorMessage(
  kind: AdminPeerCashFloatTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Super Admin to view completed Agent Liquidity transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Agent Liquidity transactions.';
    case 'business_not_found':
      return 'Business not found.';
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

export function mapAdminPeerCashFloatTxnError(
  err: unknown
): AdminPeerCashFloatTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminPeerCashFloatTxnError).message === 'string'
  ) {
    return err as AdminPeerCashFloatTxnError;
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
      message: adminPeerCashFloatTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminPeerCashFloatTxnErrorMessage('permission'),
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
        trimmedServer || adminPeerCashFloatTxnErrorMessage('business_not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(trimmedServer)) {
    return {
      kind: 'not_found',
      message: trimmedServer || adminPeerCashFloatTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        trimmedServer || adminPeerCashFloatTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message:
        trimmedServer ||
        adminPeerCashFloatTxnErrorMessage('failed_precondition'),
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
      message: adminPeerCashFloatTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminPeerCashFloatTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseAdminCompletedPeerCashFloatView(
  value: unknown
): AdminCompletedPeerCashFloatView | null {
  return parseBusinessOwnerCompletedPeerCashFloatView(value);
}

export function parseListAdminCompletedPeerCashFloatTransactionsResponse(
  data: unknown
): ListAdminCompletedPeerCashFloatTransactionsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.transactions)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminCompletedPeerCashFloatTransactions response.',
    } satisfies AdminPeerCashFloatTxnError;
  }
  const transactions: AdminCompletedPeerCashFloatView[] = [];
  for (const item of root.transactions) {
    const mapped = parseAdminCompletedPeerCashFloatView(item);
    if (mapped) transactions.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { transactions, nextPageToken };
}

export function parseGetAdminCompletedPeerCashFloatTransactionResponse(
  data: unknown
): GetAdminCompletedPeerCashFloatTransactionResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCompletedPeerCashFloatTransaction response.',
    } satisfies AdminPeerCashFloatTxnError;
  }
  const transaction = parseAdminCompletedPeerCashFloatView(root.transaction);
  if (!transaction) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminCompletedPeerCashFloatTransaction response.',
    } satisfies AdminPeerCashFloatTxnError;
  }
  return { transaction };
}

export function assertAdminPeerCashFloatBusinessId(businessId: string): string {
  const id = businessId.trim();
  if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies AdminPeerCashFloatTxnError;
  }
  return id;
}

export function resolveAdminPeerCashFloatTxnRequestId(
  routeParam: string | null | undefined
): string | null {
  return resolveOwnerPeerCashFloatRequestId(routeParam);
}

export function isAdminPeerCashFloatRouteRef(
  routeParam: string | null | undefined
): boolean {
  return isOwnerPeerCashFloatRouteRef(routeParam);
}

export const formatAdminPeerCashFloatAmount = formatOwnerPeerCashFloatAmount;
export const formatAdminPeerCashFloatAgent = formatOwnerPeerCashFloatAgent;
export const formatAdminPeerCashFloatPlacement =
  formatOwnerPeerCashFloatPlacement;
export const formatAdminPeerCashFloatCompletedAt =
  formatOwnerPeerCashFloatCompletedAt;
export const adminPeerCashFloatRequestTypeLabel =
  ownerPeerCashFloatRequestTypeLabel;
export const adminPeerCashFloatUiStatusLabel = ownerPeerCashFloatUiStatusLabel;

export const LIVE_ADMIN_PEER_CF_SCOPE_LABEL =
  'Requests from the selected business';

export const LIVE_ADMIN_PEER_CF_SCOPE_NOTE =
  'Requests from the selected business. A matched Agent from that business does not make a request owned by another requester business appear here.';

export const LIVE_ADMIN_PEER_CF_BUSINESS_GATE_NOTE =
  'Select a Business from the live directory before loading completed Agent Liquidity. Demo businesses are never used.';

export const LIVE_ADMIN_PEER_CF_STATUS_NOTE = ADMIN_PEER_CF_STATUS_DESCRIPTION;

export const LIVE_ADMIN_PEER_CF_RECEIPT_NOTE = ADMIN_PEER_CF_RECEIPT_NOTE;

export const LIVE_ADMIN_PEER_CF_SNAPSHOT_NOTE =
  'Requester and matched Agent public identities and available store/booth names are frozen from the request. Null matched store/booth IDs are omitted — they are not invented from live roster data.';
