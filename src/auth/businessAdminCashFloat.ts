import {
  mapOwnerFulfilmentMethodToLabel,
  parseGetBusinessOwnerCashFloatRequestResponse,
  parseListBusinessOwnerCashFloatRequestsResponse,
  parseOwnerCashFloatRequestListItem,
} from './businessOwnerCashFloat';
import type {
  BusinessAdminCashFloatError,
  BusinessAdminCashFloatErrorKind,
  GetBusinessAdminCashFloatRequestResponse,
  ListBusinessAdminCashFloatRequestsResponse,
} from '../types/businessAdminCashFloat';
import type {
  OwnerCashFloatRequestStatus,
  OwnerCashFloatRequestType,
} from '../types/businessOwnerCashFloat';
import {
  BA_CASH_FLOAT_STATUS_APPROVED,
  BA_CASH_FLOAT_STATUS_COMPLETED,
  BA_CASH_FLOAT_STATUS_OWNER_FULFILLED,
  BA_CASH_FLOAT_STATUS_PENDING_REVIEW,
  BA_CASH_FLOAT_STATUS_REJECTED,
} from '../types/businessAdminCashFloat';

export { mapOwnerFulfilmentMethodToLabel as baCashFloatFulfilmentMethodLabel };

export const parseBusinessAdminCashFloatRequestView =
  parseOwnerCashFloatRequestListItem;

export function businessAdminCashFloatErrorMessage(
  kind: BusinessAdminCashFloatErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Cash / Float requests.';
    case 'permission':
      return 'This account is not authorised to view Cash / Float requests for this Business.';
    case 'not_found':
      return 'Cash / Float request was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid Cash / Float request.';
    case 'failed_precondition':
      return 'Cash / Float request cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Cash / Float requests are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Cash / Float requests right now. Please try again.';
  }
}

export function mapBusinessAdminCashFloatError(
  err: unknown
): BusinessAdminCashFloatError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminCashFloatError).message === 'string'
  ) {
    return err as BusinessAdminCashFloatError;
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
      message: businessAdminCashFloatErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminCashFloatErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminCashFloatErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminCashFloatErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminCashFloatErrorMessage('failed_precondition'),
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
      message: businessAdminCashFloatErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminCashFloatErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminCashFloatRequestsResponse(
  data: unknown
): ListBusinessAdminCashFloatRequestsResponse {
  try {
    return parseListBusinessOwnerCashFloatRequestsResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      ((err as { kind: string }).kind === 'invalid_argument' ||
        (err as { kind: string }).kind === 'service_unavailable')
    ) {
      throw {
        kind: (err as { kind: string }).kind === 'invalid_argument'
          ? 'invalid_argument'
          : 'service_unavailable',
        message: 'Invalid listBusinessAdminCashFloatRequests response.',
      } satisfies BusinessAdminCashFloatError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminCashFloatRequestResponse(
  data: unknown
): GetBusinessAdminCashFloatRequestResponse {
  try {
    return parseGetBusinessOwnerCashFloatRequestResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      ((err as { kind: string }).kind === 'invalid_argument' ||
        (err as { kind: string }).kind === 'service_unavailable')
    ) {
      throw {
        kind: (err as { kind: string }).kind === 'invalid_argument'
          ? 'invalid_argument'
          : 'service_unavailable',
        message: 'Invalid getBusinessAdminCashFloatRequest response.',
      } satisfies BusinessAdminCashFloatError;
    }
    throw err;
  }
}

/** BA monitoring label — owner_fulfilled awaits Agent receipt attestation. */
export function baCashFloatStatusLabel(
  status: OwnerCashFloatRequestStatus
): string {
  switch (status) {
    case BA_CASH_FLOAT_STATUS_PENDING_REVIEW:
      return 'Pending Review';
    case BA_CASH_FLOAT_STATUS_APPROVED:
      return 'Approved';
    case BA_CASH_FLOAT_STATUS_REJECTED:
      return 'Rejected';
    case BA_CASH_FLOAT_STATUS_OWNER_FULFILLED:
      return 'Awaiting Agent receipt';
    case BA_CASH_FLOAT_STATUS_COMPLETED:
      return 'Completed';
    default:
      return status;
  }
}

export function baCashFloatRequestTypeLabel(
  type: OwnerCashFloatRequestType
): string {
  return type === 'cash' ? 'Cash' : 'Float';
}

export function formatBaCashFloatAgent(request: {
  agentDisplayName: string;
  createdByPublicAgentId: string;
}): string {
  return request.agentDisplayName?.trim() || request.createdByPublicAgentId;
}

/** Placement from saved snapshot names/ids; omit missing optional fields. */
export function formatBaCashFloatPlacement(request: {
  storeName: string | null;
  boothName: string | null;
  storeId: string;
  boothId: string;
  servicePointName: string | null;
}): string {
  const parts: string[] = [];
  if (request.storeName?.trim()) parts.push(request.storeName.trim());
  else if (request.storeId?.trim()) parts.push(request.storeId.trim());
  if (request.boothName?.trim()) parts.push(request.boothName.trim());
  else if (request.boothId?.trim()) parts.push(request.boothId.trim());
  if (request.servicePointName?.trim()) {
    parts.push(request.servicePointName.trim());
  }
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export function formatBaCashFloatAmount(request: {
  amount: string;
  currency: 'ZMW';
}): string {
  return `${request.currency} ${request.amount}`;
}

export const LIVE_BA_CASH_FLOAT_SCOPE_LABEL =
  'Cash / Float requests for your Business.';

export const LIVE_BA_CASH_FLOAT_ATTESTATION_NOTE =
  'Saved Owner fulfilment and Agent receipt reports are attestations. They do not establish a wallet debit or independently verified provider settlement.';

export const LIVE_BA_CASH_FLOAT_OWNER_FULFILLED_NOTE =
  'owner_fulfilled means Owner fulfilment is recorded and the request is awaiting Agent receipt. It is not Completed until the server returns completed.';

export const LIVE_BA_CASH_FLOAT_READ_ONLY_NOTE =
  'Read-only monitoring — no Approve, Reject, Report Fulfilment, Confirm Receipt, export, wallet, or payout actions.';
