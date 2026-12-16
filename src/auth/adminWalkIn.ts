import {
  LIVE_OWNER_WALK_IN_AMOUNT_NOTE,
  LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE,
  LIVE_OWNER_WALK_IN_STATUS_NOTE,
  formatOwnerWalkInAmount,
  formatOwnerWalkInAgent,
  formatOwnerWalkInPlacementSnapshot,
  formatOwnerWalkInRecordedAt,
  ownerWalkInTransactionTypeLabel,
  ownerWalkInUiStatusLabel,
  parseGetBusinessOwnerWalkInRecordResponse,
  parseListBusinessOwnerWalkInRecordsResponse,
  parseBusinessOwnerWalkInRecordView,
} from './businessOwnerWalkIn';
import type {
  AdminWalkInError,
  AdminWalkInErrorKind,
  GetAdminWalkInRecordResponse,
  ListAdminWalkInRecordsResponse,
} from '../types/adminWalkIn';

export function adminWalkInErrorMessage(kind: AdminWalkInErrorKind): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Walk-In activity.';
    case 'permission':
      return 'This account is not authorised to view Walk-In activity.';
    case 'business_not_found':
      return 'Business not found.';
    case 'not_found':
      return 'Walk-In activity was not found.';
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

/**
 * Maps callable errors. Distinguishes Business not found vs Walk-In not found
 * from server not-found messages.
 */
export function mapAdminWalkInError(err: unknown): AdminWalkInError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminWalkInError).message === 'string'
  ) {
    return err as AdminWalkInError;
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
  const serverLower = messageFromServer.toLowerCase();

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminWalkInErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminWalkInErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    if (
      /business not found/i.test(messageFromServer) ||
      (serverLower.includes('business') && serverLower.includes('not found'))
    ) {
      return {
        kind: 'business_not_found',
        message: adminWalkInErrorMessage('business_not_found'),
        code: normalized || code || undefined,
      };
    }
    return {
      kind: 'not_found',
      message: adminWalkInErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminWalkInErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminWalkInErrorMessage('failed_precondition'),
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
      message: adminWalkInErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminWalkInErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListAdminWalkInRecordsResponse(
  data: unknown
): ListAdminWalkInRecordsResponse {
  return parseListBusinessOwnerWalkInRecordsResponse(data);
}

export function parseGetAdminWalkInRecordResponse(
  data: unknown
): GetAdminWalkInRecordResponse {
  return parseGetBusinessOwnerWalkInRecordResponse(data);
}

export {
  parseBusinessOwnerWalkInRecordView as parseAdminWalkInRecordView,
  formatOwnerWalkInAmount as formatAdminWalkInAmount,
  formatOwnerWalkInAgent as formatAdminWalkInAgent,
  formatOwnerWalkInPlacementSnapshot as formatAdminWalkInPlacementSnapshot,
  formatOwnerWalkInRecordedAt as formatAdminWalkInRecordedAt,
  ownerWalkInTransactionTypeLabel as adminWalkInTransactionTypeLabel,
  ownerWalkInUiStatusLabel as adminWalkInUiStatusLabel,
  LIVE_OWNER_WALK_IN_AMOUNT_NOTE as LIVE_ADMIN_WALK_IN_AMOUNT_NOTE,
  LIVE_OWNER_WALK_IN_SNAPSHOT_NOTE as LIVE_ADMIN_WALK_IN_SNAPSHOT_NOTE,
  LIVE_OWNER_WALK_IN_STATUS_NOTE as LIVE_ADMIN_WALK_IN_STATUS_NOTE,
};

export const LIVE_ADMIN_WALK_IN_SCOPE_LABEL =
  'Agent-Reported Walk-In Activity for the selected Business';

export const LIVE_ADMIN_WALK_IN_BUSINESS_GATE_NOTE =
  'Select a Business from the live directory before loading Walk-In activity. Demo businesses are not used.';
