import type {
  AgentWorkShiftStatus,
  BusinessAdminEndOfDayClosureView,
  BusinessAdminEndOfDayError,
  BusinessAdminEndOfDayErrorKind,
  GetBusinessAdminEndOfDayClosureResponse,
  ListBusinessAdminEndOfDayClosuresResponse,
} from '../types/businessAdminEndOfDay';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_TIME_ZONE,
  BA_END_OF_DAY_BUSINESS_DATE_PATTERN,
  BA_END_OF_DAY_RECORD_KIND,
  BA_END_OF_DAY_STATUS_LABEL_COMPLETED,
  BA_END_OF_DAY_STATUS_LABEL_OPEN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
} from '../types/businessAdminEndOfDay';
import { readEndOfDayDeclarationPresence } from './endOfDayDeclaration';

export const LIVE_BA_EOD_CASH_UNAVAILABLE_NOTICE =
  'Cash reconciliation is unavailable. Acknowledging a declared count does not reconcile it.';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function isAttendanceStatus(value: string): value is AgentWorkShiftStatus {
  return (
    value === AGENT_WORK_SHIFT_STATUS_OPEN ||
    value === AGENT_WORK_SHIFT_STATUS_COMPLETED
  );
}

export function businessAdminEndOfDayErrorMessage(
  kind: BusinessAdminEndOfDayErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view agent attendance shifts.';
    case 'permission':
      return 'This account is not authorised to view agent attendance shifts.';
    case 'not_found':
      return 'End-of-Day record was not found.';
    case 'invalid_argument':
      return 'Invalid End-of-Day request.';
    case 'failed_precondition':
      return 'Agent attendance shifts cannot be loaded in the current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Agent attendance shifts are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load agent attendance shifts right now. Please try again.';
  }
}

export function mapBusinessAdminEndOfDayError(
  err: unknown
): BusinessAdminEndOfDayError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminEndOfDayError).message === 'string'
  ) {
    return err as BusinessAdminEndOfDayError;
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
      message: businessAdminEndOfDayErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminEndOfDayErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminEndOfDayErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminEndOfDayErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminEndOfDayErrorMessage('failed_precondition'),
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
      message: businessAdminEndOfDayErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminEndOfDayErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

/**
 * Allowlisted attendance closure. Extra cash, variance, and approval
 * fields on the wire are ignored and never returned.
 */
export function parseBusinessAdminEndOfDayClosureView(
  value: unknown
): BusinessAdminEndOfDayClosureView | null {
  const root = asRecord(value);
  if (!root) return null;

  const closureId = asTrimmedString(root.closureId);
  if (!AGENT_WORK_SHIFT_ID_PATTERN.test(closureId)) return null;
  if (asTrimmedString(root.recordKind) !== BA_END_OF_DAY_RECORD_KIND) {
    return null;
  }

  const attendanceStatus = asTrimmedString(root.attendanceStatus);
  if (!isAttendanceStatus(attendanceStatus)) return null;

  const businessId = asTrimmedString(root.businessId);
  if (!businessId) return null;

  const businessDate = asTrimmedString(root.businessDate);
  if (!BA_END_OF_DAY_BUSINESS_DATE_PATTERN.test(businessDate)) return null;
  if (asTrimmedString(root.timeZone) !== AGENT_WORK_SHIFT_TIME_ZONE) {
    return null;
  }

  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!AGENT_PUBLIC_ID_PATTERN.test(publicAgentId)) return null;

  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  if (!storeId || !boothId) return null;

  const startedAt = asTrimmedString(root.startedAt);
  if (!startedAt) return null;

  const endedAt = readNullableString(root.endedAt);
  if (attendanceStatus === AGENT_WORK_SHIFT_STATUS_COMPLETED && !endedAt) {
    return null;
  }
  if (attendanceStatus === AGENT_WORK_SHIFT_STATUS_OPEN && endedAt !== null) {
    return null;
  }

  let durationMs: number | null = null;
  if (root.durationMs === null || root.durationMs === undefined) {
    durationMs = null;
  } else if (
    typeof root.durationMs === 'number' &&
    Number.isFinite(root.durationMs) &&
    root.durationMs >= 0
  ) {
    durationMs = root.durationMs;
  } else {
    return null;
  }
  if (
    attendanceStatus === AGENT_WORK_SHIFT_STATUS_OPEN &&
    durationMs !== null
  ) {
    return null;
  }

  const statusLabel =
    asTrimmedString(root.statusLabel) ||
    (attendanceStatus === AGENT_WORK_SHIFT_STATUS_OPEN
      ? BA_END_OF_DAY_STATUS_LABEL_OPEN
      : BA_END_OF_DAY_STATUS_LABEL_COMPLETED);

  return {
    closureId,
    recordKind: BA_END_OF_DAY_RECORD_KIND,
    attendanceStatus,
    statusLabel,
    businessId,
    businessDate,
    timeZone: AGENT_WORK_SHIFT_TIME_ZONE,
    publicAgentId,
    agentDisplayName: readNullableString(root.agentDisplayName),
    storeId,
    boothId,
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    servicePointName: readNullableString(root.servicePointName),
    startedAt,
    endedAt,
    durationMs,
    declarationPresence: readEndOfDayDeclarationPresence(root),
  };
}

export function parseListBusinessAdminEndOfDayClosuresResponse(
  data: unknown
): ListBusinessAdminEndOfDayClosuresResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.closures)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminEndOfDayClosures response.',
    } satisfies BusinessAdminEndOfDayError;
  }
  const businessDate = asTrimmedString(root.businessDate);
  if (!BA_END_OF_DAY_BUSINESS_DATE_PATTERN.test(businessDate)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminEndOfDayClosures response.',
    } satisfies BusinessAdminEndOfDayError;
  }
  if (asTrimmedString(root.timeZone) !== AGENT_WORK_SHIFT_TIME_ZONE) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminEndOfDayClosures response.',
    } satisfies BusinessAdminEndOfDayError;
  }
  const closures: BusinessAdminEndOfDayClosureView[] = [];
  for (const item of root.closures) {
    const mapped = parseBusinessAdminEndOfDayClosureView(item);
    if (mapped) closures.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    businessDate,
    timeZone: AGENT_WORK_SHIFT_TIME_ZONE,
    closures,
    nextPageToken,
  };
}

export function parseGetBusinessAdminEndOfDayClosureResponse(
  data: unknown
): GetBusinessAdminEndOfDayClosureResponse {
  const root = asRecord(data);
  const closure = parseBusinessAdminEndOfDayClosureView(root?.closure);
  if (!closure) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminEndOfDayClosure response.',
    } satisfies BusinessAdminEndOfDayError;
  }
  return { closure };
}
