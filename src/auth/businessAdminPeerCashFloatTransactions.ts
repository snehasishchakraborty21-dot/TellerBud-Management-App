import {
  LIVE_OWNER_PEER_CF_RECEIPT_NOTE,
  LIVE_OWNER_PEER_CF_SCOPE_NOTE,
  LIVE_OWNER_PEER_CF_SNAPSHOT_NOTE,
  LIVE_OWNER_PEER_CF_STATUS_NOTE,
  parseBusinessOwnerCompletedPeerCashFloatView,
  parseGetBusinessOwnerCompletedPeerCashFloatResponse,
  parseListBusinessOwnerCompletedPeerCashFloatResponse,
  resolveOwnerPeerCashFloatRequestId,
  isOwnerPeerCashFloatRouteRef,
} from './businessOwnerPeerCashFloatTransactions';
import type {
  BusinessAdminPeerCashFloatTxnError,
  BusinessAdminPeerCashFloatTxnErrorKind,
  GetBusinessAdminCompletedPeerCashFloatResponse,
  ListBusinessAdminCompletedPeerCashFloatResponse,
} from '../types/businessAdminPeerCashFloatTransactions';

export {
  formatOwnerPeerCashFloatAmount as formatBaPeerCashFloatAmount,
  formatOwnerPeerCashFloatAgent as formatBaPeerCashFloatAgent,
  formatOwnerPeerCashFloatPlacement as formatBaPeerCashFloatPlacement,
  formatOwnerPeerCashFloatCompletedAt as formatBaPeerCashFloatCompletedAt,
  ownerPeerCashFloatRequestTypeLabel as baPeerCashFloatRequestTypeLabel,
  ownerPeerCashFloatUiStatusLabel as baPeerCashFloatUiStatusLabel,
} from './businessOwnerPeerCashFloatTransactions';

export const parseBusinessAdminCompletedPeerCashFloatView =
  parseBusinessOwnerCompletedPeerCashFloatView;

export const resolveBaPeerCashFloatRequestId = resolveOwnerPeerCashFloatRequestId;
export const isBaPeerCashFloatRouteRef = isOwnerPeerCashFloatRouteRef;

export function businessAdminPeerCashFloatTxnErrorMessage(
  kind: BusinessAdminPeerCashFloatTxnErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view completed Agent Liquidity transactions.';
    case 'permission':
      return 'This account is not authorised to view completed Agent Liquidity.';
    case 'not_found':
      return 'Peer Cash/Float transaction was not found for this Business Admin.';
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

export function mapBusinessAdminPeerCashFloatTxnError(
  err: unknown
): BusinessAdminPeerCashFloatTxnError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminPeerCashFloatTxnError).message === 'string'
  ) {
    return err as BusinessAdminPeerCashFloatTxnError;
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
      message: businessAdminPeerCashFloatTxnErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminPeerCashFloatTxnErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminPeerCashFloatTxnErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminPeerCashFloatTxnErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminPeerCashFloatTxnErrorMessage('failed_precondition'),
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
      message: businessAdminPeerCashFloatTxnErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminPeerCashFloatTxnErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminCompletedPeerCashFloatResponse(
  data: unknown
): ListBusinessAdminCompletedPeerCashFloatResponse {
  try {
    return parseListBusinessOwnerCompletedPeerCashFloatResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminCompletedPeerCashFloat response.',
      } satisfies BusinessAdminPeerCashFloatTxnError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminCompletedPeerCashFloatResponse(
  data: unknown
): GetBusinessAdminCompletedPeerCashFloatResponse {
  try {
    return parseGetBusinessOwnerCompletedPeerCashFloatResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminCompletedPeerCashFloat response.',
      } satisfies BusinessAdminPeerCashFloatTxnError;
    }
    throw err;
  }
}

export const LIVE_BA_PEER_CF_SCOPE_LABEL = 'Requests from your business';

export const LIVE_BA_PEER_CF_SCOPE_NOTE = LIVE_OWNER_PEER_CF_SCOPE_NOTE;
export const LIVE_BA_PEER_CF_STATUS_NOTE = LIVE_OWNER_PEER_CF_STATUS_NOTE;
export const LIVE_BA_PEER_CF_RECEIPT_NOTE = LIVE_OWNER_PEER_CF_RECEIPT_NOTE;
export const LIVE_BA_PEER_CF_SNAPSHOT_NOTE = LIVE_OWNER_PEER_CF_SNAPSHOT_NOTE;