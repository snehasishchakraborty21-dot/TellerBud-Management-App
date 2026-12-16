import {
  parseBusinessOwnerAgentWorkShiftView,
  parseGetBusinessOwnerAgentWorkShiftResponse,
  parseListBusinessOwnerAgentWorkShiftsResponse,
} from './businessOwnerAgentWorkShift';
import type {
  BusinessAdminAgentWorkShiftError,
  BusinessAdminAgentWorkShiftErrorKind,
  GetBusinessAdminAgentWorkShiftResponse,
  ListBusinessAdminAgentWorkShiftsResponse,
} from '../types/businessAdminAgentWorkShift';

export {
  agentDisplayInitials,
  formatOwnerWorkShiftAttendanceTime as formatBaWorkShiftAttendanceTime,
  formatOwnerWorkShiftClockTime as formatBaWorkShiftClockTime,
  formatOwnerWorkShiftStoreBoothSnapshot as formatBaWorkShiftStoreBoothSnapshot,
  ownerWorkShiftStatusLabel as baWorkShiftStatusLabel,
  summarizeLiveAttendanceShifts,
  LIVE_ATTENDANCE_HONESTY_NOTICE,
  LIVE_EOD_UNAVAILABLE_NOTICE,
} from './businessOwnerAgentWorkShift';

export const parseBusinessAdminAgentWorkShiftView =
  parseBusinessOwnerAgentWorkShiftView;

export function businessAdminAgentWorkShiftErrorMessage(
  kind: BusinessAdminAgentWorkShiftErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Agent attendance shifts.';
    case 'permission':
      return 'This account is not authorised to view Agent attendance shifts.';
    case 'not_found':
      return 'Attendance shift was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid attendance shift request.';
    case 'failed_precondition':
      return 'Attendance shifts cannot be loaded in the current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Attendance shifts are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load attendance shifts right now. Please try again.';
  }
}

export function mapBusinessAdminAgentWorkShiftError(
  err: unknown
): BusinessAdminAgentWorkShiftError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminAgentWorkShiftError).message === 'string'
  ) {
    return err as BusinessAdminAgentWorkShiftError;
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
      message: businessAdminAgentWorkShiftErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminAgentWorkShiftErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminAgentWorkShiftErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminAgentWorkShiftErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminAgentWorkShiftErrorMessage('failed_precondition'),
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
      message: businessAdminAgentWorkShiftErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminAgentWorkShiftErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseListBusinessAdminAgentWorkShiftsResponse(
  data: unknown
): ListBusinessAdminAgentWorkShiftsResponse {
  try {
    return parseListBusinessOwnerAgentWorkShiftsResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminAgentWorkShifts response.',
      } satisfies BusinessAdminAgentWorkShiftError;
    }
    throw err;
  }
}

export function parseGetBusinessAdminAgentWorkShiftResponse(
  data: unknown
): GetBusinessAdminAgentWorkShiftResponse {
  try {
    return parseGetBusinessOwnerAgentWorkShiftResponse(data);
  } catch (err) {
    if (
      err &&
      typeof err === 'object' &&
      'kind' in err &&
      (err as { kind: string }).kind === 'invalid_argument'
    ) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid getBusinessAdminAgentWorkShift response.',
      } satisfies BusinessAdminAgentWorkShiftError;
    }
    throw err;
  }
}

export const LIVE_BA_ATTENDANCE_HONESTY_NOTICE =
  'Attendance is an Agent-recorded shift. An open shift is not online presence or current booth. An ended shift is not financial reconciliation.';

export const LIVE_BA_EOD_UNAVAILABLE_NOTICE =
  'Cash End-of-Day reconciliation is not available for Business Admin. Live Attendance shows Agent-recorded shifts only — not expected cash, declared cash/float, variance, check-in, Start/End, or export controls.';
