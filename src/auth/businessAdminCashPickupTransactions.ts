import {
  LIVE_OWNER_CP_TXN_FEE_NOTE,
  LIVE_OWNER_CP_TXN_SNAPSHOT_NOTE,
  LIVE_OWNER_CP_TXN_STATUS_NOTE,
  parseBusinessOwnerCashPickupTransactionView,
  parseGetBusinessOwnerCashPickupTransactionResponse,
  parseListBusinessOwnerCashPickupTransactionsResponse,
  resolveOwnerCashPickupTxnRequestId,
} from './businessOwnerCashPickupTransactions';
import type {
  BusinessAdminCashPickupTxnError,
  BusinessAdminCashPickupTxnErrorKind,
  GetBusinessAdminCashPickupTransactionResponse,
  ListBusinessAdminCashPickupTransactionsResponse,
} from '../types/businessAdminCashPickupTransactions';

export {
  formatOwnerCashPickupTxnAmount as formatBaCashPickupTxnAmount,
  formatOwnerCashPickupTxnAgent as formatBaCashPickupTxnAgent,
  formatOwnerCashPickupTxnAssignmentSnapshot as formatBaCashPickupTxnAssignmentSnapshot,
  formatOwnerCashPickupTxnCompletedAt as formatBaCashPickupTxnCompletedAt,
  ownerCashPickupTxnTransactionTypeLabel as baCashPickupTxnTransactionTypeLabel,
  ownerCashPickupTxnUiStatusLabel as baCashPickupTxnUiStatusLabel,
} from './businessOwnerCashPickupTransactions';

export const parseBusinessAdminCashPickupTransactionView =
  parseBusinessOwnerCashPickupTransactionView;

export const resolveBaCashPickupTxnRequestId = resolveOwnerCashPickupTxnRequestId;

export function businessAdminCashPickupTxnErrorMessage(
  kind: BusinessAdminCashPickupTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view completed Cash Pickup transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Cash Pickup transactions.';
    case 'not_found':
      return 'Cash Pickup transaction was not found for this Business Admin.';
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

export function mapBusinessAdminCashPickupTxnError(
  err: unknown
): BusinessAdminCashPickupTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminCashPickupTxnError).message === 'string'
  ) {
    return err as BusinessAdminCashPickupTxnError;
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
      message: businessAdminCashPickupTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminCashPickupTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminCashPickupTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminCashPickupTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminCashPickupTxnErrorMessage('failed_precondition'),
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
      message: businessAdminCashPickupTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminCashPickupTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminCashPickupTransactionsResponse(
  data: unknown
): ListBusinessAdminCashPickupTransactionsResponse {
  try {
    return parseListBusinessOwnerCashPickupTransactionsResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminCashPickupTransactions response.',
      } satisfies BusinessAdminCashPickupTxnError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminCashPickupTransactionResponse(
  data: unknown
): GetBusinessAdminCashPickupTransactionResponse {
  try {
    return parseGetBusinessOwnerCashPickupTransactionResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminCashPickupTransaction response.',
      } satisfies BusinessAdminCashPickupTxnError;
    }
    throw err;
  }
}

export const LIVE_BA_CP_TXN_SCOPE_LABEL =
  'Completed Cash Pickup transactions for your Business';

export const LIVE_BA_CP_TXN_STATUS_NOTE = LIVE_OWNER_CP_TXN_STATUS_NOTE;
export const LIVE_BA_CP_TXN_FEE_NOTE = LIVE_OWNER_CP_TXN_FEE_NOTE;
export const LIVE_BA_CP_TXN_SNAPSHOT_NOTE = LIVE_OWNER_CP_TXN_SNAPSHOT_NOTE;

export const LIVE_BA_CP_TXN_OTHER_CATEGORIES_NOTE =
  'This tab is Completed Cash Pickup only. Switch tabs for Completed Agent Liquidity or Completed Owner Cash/Float. Recorded Walk-In stays on its own page. Wallet, charges, and in-progress request queues are not merged here.';