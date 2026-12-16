import {
  LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL,
  parseBusinessOwnerCashPickupRequestView,
  parseGetBusinessOwnerCashPickupRequestResponse,
  parseListBusinessOwnerCashPickupRequestsResponse,
} from './businessOwnerCashPickup';
import type {
  BusinessAdminCashPickupError,
  BusinessAdminCashPickupErrorKind,
  GetBusinessAdminCashPickupRequestResponse,
  ListBusinessAdminCashPickupRequestsResponse,
} from '../types/businessAdminCashPickup';
import type { OwnerCashPickupHoldState } from '../types/businessOwnerCashPickup';
import {
  BA_CASH_PICKUP_HOLD_HELD,
  BA_CASH_PICKUP_HOLD_RELEASED,
  BA_CASH_PICKUP_HOLD_SETTLED,
} from '../types/businessAdminCashPickup';

export {
  formatOwnerCashPickupAssignment as formatBaCashPickupAssignment,
  ownerCashPickupStatusLabel as baCashPickupStatusLabel,
  ownerCashPickupHoldStateLabel as baCashPickupHoldStateLabel,
  LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL,
} from './businessOwnerCashPickup';

export const parseBusinessAdminCashPickupRequestView =
  parseBusinessOwnerCashPickupRequestView;

export function businessAdminCashPickupErrorMessage(
  kind: BusinessAdminCashPickupErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view assigned Cash Pickup requests.';
    case 'permission':
      return 'This account is not authorised to view Cash Pickup requests for this Business.';
    case 'not_found':
      return 'Cash Pickup request was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid Cash Pickup request.';
    case 'failed_precondition':
      return 'Cash Pickup request cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Cash Pickup requests are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Cash Pickup requests right now. Please try again.';
  }
}

export function mapBusinessAdminCashPickupError(
  err: unknown
): BusinessAdminCashPickupError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminCashPickupError).message === 'string'
  ) {
    return err as BusinessAdminCashPickupError;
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
      message: businessAdminCashPickupErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminCashPickupErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminCashPickupErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminCashPickupErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminCashPickupErrorMessage('failed_precondition'),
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
      message: businessAdminCashPickupErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminCashPickupErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminCashPickupRequestsResponse(
  data: unknown
): ListBusinessAdminCashPickupRequestsResponse {
  try {
    return parseListBusinessOwnerCashPickupRequestsResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminCashPickupRequests response.',
      } satisfies BusinessAdminCashPickupError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminCashPickupRequestResponse(
  data: unknown
): GetBusinessAdminCashPickupRequestResponse {
  try {
    return parseGetBusinessOwnerCashPickupRequestResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminCashPickupRequest response.',
      } satisfies BusinessAdminCashPickupError;
    }
    throw err;
  }
}

/** Session-scoped BA Assigned Cash Pickup — not awaiting_agent / unassigned. */
export const LIVE_BA_CASH_PICKUP_SCOPE_LABEL =
  'Cash Pickup assigned to your business.';

export const LIVE_BA_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL =
  LIVE_CASH_PICKUP_PROVIDER_CONFIRMATION_LABEL;

export function baCashPickupHoldStateDescription(
  holdState: OwnerCashPickupHoldState
): string {
  switch (holdState) {
    case BA_CASH_PICKUP_HOLD_HELD:
      return 'A reservation-fee wallet hold is recorded as held. Business Admins cannot pay or release holds from this view.';
    case BA_CASH_PICKUP_HOLD_SETTLED:
      return 'The reservation-fee wallet hold is recorded as settled. This is not Business Admin-controlled payment.';
    case BA_CASH_PICKUP_HOLD_RELEASED:
      return 'The reservation-fee wallet hold is recorded as released. Business Admins cannot release holds from this view.';
    default:
      return 'Wallet hold state is unknown for this request. Business Admins cannot pay or release holds from this view.';
  }
}
