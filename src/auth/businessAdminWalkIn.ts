import {
  LIVE_OWNER_WALK_IN_AMOUNT_NOTE,
  LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE,
  LIVE_OWNER_WALK_IN_STATUS_NOTE,
  parseBusinessOwnerWalkInRecordView,
  parseGetBusinessOwnerWalkInRecordResponse,
  parseListBusinessOwnerWalkInRecordsResponse,
} from './businessOwnerWalkIn';
import type {
  BusinessAdminWalkInError,
  BusinessAdminWalkInErrorKind,
  GetBusinessAdminWalkInRecordResponse,
  ListBusinessAdminWalkInRecordsResponse,
} from '../types/businessAdminWalkIn';

export {
  formatOwnerWalkInAmount as formatBaWalkInAmount,
  formatOwnerWalkInAgent as formatBaWalkInAgent,
  formatOwnerWalkInPlacementSnapshot as formatBaWalkInPlacementSnapshot,
  formatOwnerWalkInRecordedAt as formatBaWalkInRecordedAt,
  ownerWalkInTransactionTypeLabel as baWalkInTransactionTypeLabel,
  ownerWalkInUiStatusLabel as baWalkInUiStatusLabel,
  LIVE_OWNER_WALK_IN_AMOUNT_NOTE,
  LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE,
  LIVE_OWNER_WALK_IN_STATUS_NOTE,
} from './businessOwnerWalkIn';

export const parseBusinessAdminWalkInRecordView =
  parseBusinessOwnerWalkInRecordView;

export function businessAdminWalkInErrorMessage(
  kind: BusinessAdminWalkInErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Walk-In activity.';
    case 'permission':
      return 'This account is not authorised to view Walk-In activity.';
    case 'not_found':
      return 'Walk-In activity was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid Walk-In activity request.';
    case 'failed_precondition':
      return 'Walk-In activity cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Walk-In activity is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Walk-In activity right now. Please try again.';
  }
}

export function mapBusinessAdminWalkInError(
  err: unknown
): BusinessAdminWalkInError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminWalkInError).message === 'string'
  ) {
    return err as BusinessAdminWalkInError;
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
      message: businessAdminWalkInErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminWalkInErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminWalkInErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminWalkInErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminWalkInErrorMessage('failed_precondition'),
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
      message: businessAdminWalkInErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminWalkInErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminWalkInRecordsResponse(
  data: unknown
): ListBusinessAdminWalkInRecordsResponse {
  try {
    return parseListBusinessOwnerWalkInRecordsResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminWalkInRecords response.',
      } satisfies BusinessAdminWalkInError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminWalkInRecordResponse(
  data: unknown
): GetBusinessAdminWalkInRecordResponse {
  try {
    return parseGetBusinessOwnerWalkInRecordResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminWalkInRecord response.',
      } satisfies BusinessAdminWalkInError;
    }
    throw err;
  }
}

/** Session-scoped BA Walk-In directory — not Mobile Money settlement. */
export const LIVE_BA_WALK_IN_SCOPE_LABEL =
  'Agent-Reported Walk-In Activity for your Business';

export const LIVE_BA_WALK_IN_AMOUNT_NOTE = LIVE_OWNER_WALK_IN_AMOUNT_NOTE;
export const LIVE_BA_WALK_IN_SNAPSHOT_NOTE = LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE;
export const LIVE_BA_WALK_IN_STATUS_NOTE = LIVE_OWNER_WALK_IN_STATUS_NOTE;

export const LIVE_BA_WALK_IN_PROVIDER_NOTE =
  'Provider verification not recorded. This is Agent-reported activity only — not completed, paid, or settled.';
