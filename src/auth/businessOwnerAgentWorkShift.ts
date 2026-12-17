import type {
  AgentWorkShiftStatus,
  BusinessOwnerAgentWorkShiftError,
  BusinessOwnerAgentWorkShiftErrorKind,
  BusinessOwnerAgentWorkShiftView,
  GetBusinessOwnerAgentWorkShiftResponse,
  ListBusinessOwnerAgentWorkShiftsResponse,
  LiveAttendanceShiftMetrics,
} from '../types/businessOwnerAgentWorkShift';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ATTENDANCE_KIND,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  AGENT_WORK_SHIFT_TIME_ZONE,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN,
  OWNER_WORK_SHIFT_STATUS_DESCRIPTION_COMPLETED,
  OWNER_WORK_SHIFT_STATUS_DESCRIPTION_OPEN,
  OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED,
  OWNER_WORK_SHIFT_STATUS_LABEL_OPEN,
} from '../types/businessOwnerAgentWorkShift';
import { readEndOfDayDeclarationPresence } from './endOfDayDeclaration';
import { formatWithdrawalDate } from '../utils/formatters';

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

function isShiftStatus(value: string): value is AgentWorkShiftStatus {
  return (
    value === AGENT_WORK_SHIFT_STATUS_OPEN ||
    value === AGENT_WORK_SHIFT_STATUS_COMPLETED
  );
}

export function businessOwnerAgentWorkShiftErrorMessage(
  kind: BusinessOwnerAgentWorkShiftErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view Agent attendance shifts.';
    case 'permission':
      return 'This account is not authorised to view Agent attendance shifts.';
    case 'not_found':
      return 'Attendance shift was not found for this Business Owner.';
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

export function mapBusinessOwnerAgentWorkShiftError(
  err: unknown
): BusinessOwnerAgentWorkShiftError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerAgentWorkShiftError).message === 'string'
  ) {
    return err as BusinessOwnerAgentWorkShiftError;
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
      message: businessOwnerAgentWorkShiftErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerAgentWorkShiftErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessOwnerAgentWorkShiftErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerAgentWorkShiftErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessOwnerAgentWorkShiftErrorMessage('failed_precondition'),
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
      message: businessOwnerAgentWorkShiftErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerAgentWorkShiftErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseBusinessOwnerAgentWorkShiftView(
  value: unknown
): BusinessOwnerAgentWorkShiftView | null {
  const root = asRecord(value);
  if (!root) return null;

  const shiftId = asTrimmedString(root.shiftId);
  if (!AGENT_WORK_SHIFT_ID_PATTERN.test(shiftId)) return null;

  const statusRaw = asTrimmedString(root.status);
  if (!isShiftStatus(statusRaw)) return null;

  if (asTrimmedString(root.attendanceKind) !== AGENT_WORK_SHIFT_ATTENDANCE_KIND) {
    return null;
  }

  const businessId = asTrimmedString(root.businessId);
  if (!businessId) return null;

  const businessDate = asTrimmedString(root.businessDate);
  if (!OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(businessDate)) return null;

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
  if (statusRaw === AGENT_WORK_SHIFT_STATUS_COMPLETED && !endedAt) return null;
  if (statusRaw === AGENT_WORK_SHIFT_STATUS_OPEN && endedAt !== null) return null;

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
  if (statusRaw === AGENT_WORK_SHIFT_STATUS_OPEN && durationMs !== null) {
    return null;
  }

  const statusLabel =
    statusRaw === AGENT_WORK_SHIFT_STATUS_OPEN
      ? OWNER_WORK_SHIFT_STATUS_LABEL_OPEN
      : OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED;
  const statusDescription =
    statusRaw === AGENT_WORK_SHIFT_STATUS_OPEN
      ? OWNER_WORK_SHIFT_STATUS_DESCRIPTION_OPEN
      : OWNER_WORK_SHIFT_STATUS_DESCRIPTION_COMPLETED;

  return {
    shiftId,
    status: statusRaw,
    attendanceKind: AGENT_WORK_SHIFT_ATTENDANCE_KIND,
    statusLabel,
    statusDescription:
      asTrimmedString(root.statusDescription) || statusDescription,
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

export function parseListBusinessOwnerAgentWorkShiftsResponse(
  data: unknown
): ListBusinessOwnerAgentWorkShiftsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.shifts)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerAgentWorkShifts response.',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  const shifts: BusinessOwnerAgentWorkShiftView[] = [];
  for (const item of root.shifts) {
    const mapped = parseBusinessOwnerAgentWorkShiftView(item);
    if (mapped) shifts.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { shifts, nextPageToken };
}

export function parseGetBusinessOwnerAgentWorkShiftResponse(
  data: unknown
): GetBusinessOwnerAgentWorkShiftResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerAgentWorkShift response.',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  const shift = parseBusinessOwnerAgentWorkShiftView(root.shift);
  if (!shift) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerAgentWorkShift response.',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  return { shift };
}

/** Owner UI label for wire status. */
export function ownerWorkShiftStatusLabel(
  status: AgentWorkShiftStatus
): string {
  return status === AGENT_WORK_SHIFT_STATUS_OPEN
    ? OWNER_WORK_SHIFT_STATUS_LABEL_OPEN
    : OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED;
}

/** Africa/Lusaka clock time from an ISO instant (e.g. "07:45 AM"). */
export function formatOwnerWorkShiftClockTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: AGENT_WORK_SHIFT_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const parts = formatter.formatToParts(date);
    let hour = '';
    let minute = '';
    let dayPeriod = '';
    for (const p of parts) {
      if (p.type === 'hour') hour = p.value;
      if (p.type === 'minute') minute = p.value;
      if (p.type === 'dayPeriod') dayPeriod = p.value.toUpperCase();
    }
    if (!hour || !minute) return formatWithdrawalDate(iso);
    return `${hour}:${minute} ${dayPeriod}`.trim();
  } catch {
    return '—';
  }
}

/**
 * Wall-clock duration labeled as attendance time.
 * Open shifts (null duration) → "In progress".
 */
export function formatOwnerWorkShiftAttendanceTime(
  durationMs: number | null,
  status: AgentWorkShiftStatus
): string {
  if (status === AGENT_WORK_SHIFT_STATUS_OPEN || durationMs === null) {
    return 'In progress';
  }
  const totalMinutes = Math.floor(durationMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return hours === 1 ? '1 hr' : `${hours} hrs`;
  }
  const hrLabel = hours === 1 ? '1 hr' : `${hours} hrs`;
  return `${hrLabel} ${minutes} min`;
}

export function formatOwnerWorkShiftStoreBoothSnapshot(
  shift: Pick<
    BusinessOwnerAgentWorkShiftView,
    'storeName' | 'boothName' | 'servicePointName' | 'storeId' | 'boothId'
  >
): string {
  const store = shift.storeName?.trim() || shift.storeId;
  const booth = shift.boothName?.trim() || shift.boothId;
  const parts = [store, booth];
  if (shift.servicePointName?.trim()) {
    parts.push(shift.servicePointName.trim());
  }
  return parts.join(' · ');
}

export function agentDisplayInitials(
  agentDisplayName: string | null,
  publicAgentId: string
): string {
  const name = agentDisplayName?.trim();
  if (name) {
    const bits = name.split(/\s+/).filter(Boolean);
    if (bits.length >= 2) {
      return `${bits[0]![0] ?? ''}${bits[1]![0] ?? ''}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  const digits = publicAgentId.replace(/\D/g, '');
  return digits.slice(-2) || 'AG';
}

export function summarizeLiveAttendanceShifts(
  shifts: BusinessOwnerAgentWorkShiftView[]
): LiveAttendanceShiftMetrics {
  let attendanceOpen = 0;
  let attendanceEnded = 0;
  for (const shift of shifts) {
    if (shift.status === AGENT_WORK_SHIFT_STATUS_OPEN) attendanceOpen += 1;
    else if (shift.status === AGENT_WORK_SHIFT_STATUS_COMPLETED) {
      attendanceEnded += 1;
    }
  }
  return {
    totalShifts: shifts.length,
    attendanceOpen,
    attendanceEnded,
  };
}

export const LIVE_ATTENDANCE_HONESTY_NOTICE =
  'Attendance is an Agent-recorded shift. It does not verify on-site presence or reconcile cash.';

export const LIVE_EOD_UNAVAILABLE_NOTICE =
  'Cash End-of-Day reconciliation is not available in the live portal yet. Live Attendance shows Agent-recorded shifts only — not expected cash, declared cash/float, variance, or Reconciled status.';

export const LIVE_OWNER_EOD_CASH_UNAVAILABLE_NOTICE =
  'Cash reconciliation is unavailable. Acknowledging a declared count does not reconcile it.';
