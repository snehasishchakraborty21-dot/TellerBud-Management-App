import {
  DEFAULT_ONBOARDING_EXECUTIVES_PAGE_SIZE,
  MAX_ONBOARDING_EXECUTIVES_PAGE_SIZE,
  ONBOARDING_APPOINTMENT_UTC_OFFSET,
  type ActiveExecutiveRosterOption,
  type AssignBusinessOnboardingExecutiveResponse,
  type BusinessOnboardingAssignError,
  type BusinessOnboardingAssignErrorKind,
  type ExecutiveAssignmentRecord,
  type ListBusinessOnboardingExecutivesResponse,
} from '../types/businessOnboardingAssign';

const APPOINTMENT_LOCAL_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.\d{1,9})?)?$/;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Default datetime-local value (~2 days ahead) using Africa/Lusaka wall clock
 * parts, not the browser's local timezone.
 */
export function defaultOnboardingAppointmentLocalValue(
  daysAhead = 2
): string {
  const now = new Date();
  const target = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lusaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(target);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/**
 * Formats a datetime-local wall clock as an Africa/Lusaka instant with an
 * explicit +02:00 offset. Does not use the browser timezone.
 */
export function formatOnboardingAppointmentWithApprovedOffset(
  localDateTime: string
): string {
  const trimmed = localDateTime.trim();
  const match = trimmed.match(APPOINTMENT_LOCAL_PATTERN);
  if (!match) {
    throw {
      kind: 'invalid_argument',
      message:
        'Choose a valid onboarding date and time. It will be saved in Africa/Lusaka (+02:00).',
    } satisfies BusinessOnboardingAssignError;
  }
  const base = match[1];
  const seconds = match[2] ?? '00';
  const withOffset = `${base}:${seconds}${ONBOARDING_APPOINTMENT_UTC_OFFSET}`;
  if (!Number.isFinite(Date.parse(withOffset))) {
    throw {
      kind: 'invalid_argument',
      message: 'scheduledOnboardingDate must be a valid appointment instant.',
    } satisfies BusinessOnboardingAssignError;
  }
  return withOffset;
}

function parseAssignment(value: unknown): ExecutiveAssignmentRecord {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment response was missing executiveAssignment.',
    } satisfies BusinessOnboardingAssignError;
  }
  const executiveId = asTrimmedString(root.executiveId);
  const executiveName = asTrimmedString(root.executiveName);
  const assignedAt = asTrimmedString(root.assignedAt);
  const scheduledOnboardingDate = asTrimmedString(root.scheduledOnboardingDate);
  const status = asTrimmedString(root.status);
  if (
    !executiveId ||
    !executiveName ||
    !assignedAt ||
    !scheduledOnboardingDate ||
    status !== 'Scheduled'
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment response had an incomplete executiveAssignment.',
    } satisfies BusinessOnboardingAssignError;
  }
  const notes = asTrimmedString(root.appointmentNotes);
  const assignment: ExecutiveAssignmentRecord = {
    executiveId,
    executiveName,
    assignedAt,
    scheduledOnboardingDate,
    status: 'Scheduled',
  };
  if (notes) assignment.appointmentNotes = notes;
  return assignment;
}

export function clampOnboardingExecutivesPageSize(pageSize?: number): number {
  if (
    typeof pageSize !== 'number' ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1
  ) {
    return DEFAULT_ONBOARDING_EXECUTIVES_PAGE_SIZE;
  }
  return Math.min(pageSize, MAX_ONBOARDING_EXECUTIVES_PAGE_SIZE);
}

function parseExecutiveListItem(value: unknown): ActiveExecutiveRosterOption {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Executive roster response contained an invalid entry.',
    } satisfies BusinessOnboardingAssignError;
  }
  const executiveId = asTrimmedString(root.executiveId);
  const name = asTrimmedString(root.name);
  if (!executiveId || !name) {
    throw {
      kind: 'service_unavailable',
      message: 'Executive roster entry was missing executiveId or name.',
    } satisfies BusinessOnboardingAssignError;
  }
  return { executiveId, name };
}

export function parseListBusinessOnboardingExecutivesResponse(
  data: unknown
): ListBusinessOnboardingExecutivesResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Executive roster response from onboarding service.',
    } satisfies BusinessOnboardingAssignError;
  }
  if (!Array.isArray(root.executives)) {
    throw {
      kind: 'service_unavailable',
      message: 'Executive roster response was missing executives.',
    } satisfies BusinessOnboardingAssignError;
  }
  const executives = root.executives.map(parseExecutiveListItem);
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { executives, nextPageToken };
}

export function parseAssignBusinessOnboardingExecutiveResponse(
  data: unknown
): AssignBusinessOnboardingExecutiveResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty assign-executive response from onboarding service.',
    } satisfies BusinessOnboardingAssignError;
  }

  const applicationId = asTrimmedString(root.applicationId);
  const status = asTrimmedString(root.status);
  const created =
    typeof root.created === 'boolean'
      ? root.created
      : String(root.created).toLowerCase() === 'true';

  if (!applicationId || status !== 'Onboarding in Progress') {
    throw {
      kind: 'service_unavailable',
      message: 'Assign-executive response was missing required fields.',
    } satisfies BusinessOnboardingAssignError;
  }

  return {
    applicationId,
    status: 'Onboarding in Progress',
    executiveAssignment: parseAssignment(root.executiveAssignment),
    created,
  };
}

export function businessOnboardingAssignErrorMessage(
  kind: BusinessOnboardingAssignErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin before assigning an Executive.';
    case 'permission':
      return 'This account is not authorised to assign Executives.';
    case 'not_found':
      return 'Onboarding application not found.';
    case 'failed_precondition':
      return 'This application cannot be assigned in its current status, or the Executive is not active.';
    case 'aborted':
      return 'A conflicting Executive assignment was already made by another admin. Refresh and review the current assignment.';
    case 'invalid_argument':
      return 'Invalid assignment request. Check the Executive and appointment date/time.';
    case 'roster_unavailable':
      return 'Unable to load the Executive roster. Retry to continue.';
    case 'service_unavailable':
      return 'Assignment is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to assign an Executive right now. Please try again.';
  }
}

export function mapBusinessOnboardingAssignError(
  err: unknown
): BusinessOnboardingAssignError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOnboardingAssignError).message === 'string'
  ) {
    return err as BusinessOnboardingAssignError;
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

  if (normalized === 'unauthenticated') {
    return {
      kind: 'unauthenticated',
      code: normalized,
      message: businessOnboardingAssignErrorMessage('unauthenticated'),
    };
  }
  if (normalized === 'permission-denied') {
    return {
      kind: 'permission',
      code: normalized,
      message: businessOnboardingAssignErrorMessage('permission'),
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      code: normalized,
      message:
        messageFromServer || businessOnboardingAssignErrorMessage('not_found'),
    };
  }
  if (normalized === 'aborted') {
    return {
      kind: 'aborted',
      code: normalized,
      message:
        messageFromServer || businessOnboardingAssignErrorMessage('aborted'),
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingAssignErrorMessage('failed_precondition'),
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      code: normalized,
      message:
        messageFromServer ||
        businessOnboardingAssignErrorMessage('invalid_argument'),
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'service_unavailable',
      code: normalized,
      message: businessOnboardingAssignErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || businessOnboardingAssignErrorMessage('unknown'),
  };
}
