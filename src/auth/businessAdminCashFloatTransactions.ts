import {
  LIVE_OWNER_CF_TXN_EVENTS_NOTE,
  LIVE_OWNER_CF_TXN_RECEIPT_NOTE,
  LIVE_OWNER_CF_TXN_SNAPSHOT_NOTE,
  LIVE_OWNER_CF_TXN_STATUS_NOTE,
  parseBusinessOwnerCompletedCashFloatTransactionView,
  parseGetBusinessOwnerCompletedCashFloatTransactionResponse,
  parseListBusinessOwnerCompletedCashFloatTransactionsResponse,
  resolveOwnerCashFloatTxnRequestId,
  isOwnerCashFloatTxnRouteRef,
} from './businessOwnerCashFloatTransactions';
import type {
  BusinessAdminCashFloatTxnError,
  BusinessAdminCashFloatTxnErrorKind,
  GetBusinessAdminCompletedCashFloatTransactionResponse,
  ListBusinessAdminCompletedCashFloatTransactionsResponse,
} from '../types/businessAdminCashFloatTransactions';

export {
  formatOwnerCashFloatTxnAmount as formatBaCashFloatTxnAmount,
  formatOwnerCashFloatTxnAgent as formatBaCashFloatTxnAgent,
  formatOwnerCashFloatTxnPlacement as formatBaCashFloatTxnPlacement,
  formatOwnerCashFloatTxnCompletedAt as formatBaCashFloatTxnCompletedAt,
  ownerCashFloatTxnRequestTypeLabel as baCashFloatTxnRequestTypeLabel,
  ownerCashFloatTxnFulfilmentMethodLabel as baCashFloatTxnFulfilmentMethodLabel,
  ownerCashFloatTxnUiStatusLabel as baCashFloatTxnUiStatusLabel,
} from './businessOwnerCashFloatTransactions';

export const parseBusinessAdminCompletedCashFloatTransactionView =
  parseBusinessOwnerCompletedCashFloatTransactionView;

export const resolveBaCashFloatTxnRequestId = resolveOwnerCashFloatTxnRequestId;
export const isBaCashFloatTxnRouteRef = isOwnerCashFloatTxnRouteRef;

export function businessAdminCashFloatTxnErrorMessage(
  kind: BusinessAdminCashFloatTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view completed Owner Cash/Float transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Owner Cash/Float.';
    case 'not_found':
      return 'Owner Cash/Float transaction was not found for this Business Admin.';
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

export function mapBusinessAdminCashFloatTxnError(
  err: unknown
): BusinessAdminCashFloatTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminCashFloatTxnError).message === 'string'
  ) {
    return err as BusinessAdminCashFloatTxnError;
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
      message: businessAdminCashFloatTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminCashFloatTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminCashFloatTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminCashFloatTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminCashFloatTxnErrorMessage('failed_precondition'),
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
      message: businessAdminCashFloatTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminCashFloatTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminCompletedCashFloatTransactionsResponse(
  data: unknown
): ListBusinessAdminCompletedCashFloatTransactionsResponse {
  try {
    return parseListBusinessOwnerCompletedCashFloatTransactionsResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message:
          'Invalid listBusinessAdminCompletedCashFloatTransactions response.',
      } satisfies BusinessAdminCashFloatTxnError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminCompletedCashFloatTransactionResponse(
  data: unknown
): GetBusinessAdminCompletedCashFloatTransactionResponse {
  try {
    return parseGetBusinessOwnerCompletedCashFloatTransactionResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message:
          'Invalid getBusinessAdminCompletedCashFloatTransaction response.',
      } satisfies BusinessAdminCashFloatTxnError;
    }
    throw err;
  }
}

export const LIVE_BA_CF_TXN_SCOPE_LABEL =
  'Completed Owner→Agent Cash/Float for your Business';

export const LIVE_BA_CF_TXN_STATUS_NOTE = LIVE_OWNER_CF_TXN_STATUS_NOTE;
export const LIVE_BA_CF_TXN_RECEIPT_NOTE = LIVE_OWNER_CF_TXN_RECEIPT_NOTE;
export const LIVE_BA_CF_TXN_SNAPSHOT_NOTE = LIVE_OWNER_CF_TXN_SNAPSHOT_NOTE;
export const LIVE_BA_CF_TXN_EVENTS_NOTE = LIVE_OWNER_CF_TXN_EVENTS_NOTE;