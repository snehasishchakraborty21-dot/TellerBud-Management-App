import type {
  AdminTellerBudEmployeeHistoryEvent,
  AdminTellerBudEmployeeStatus,
  AdminTellerBudEmployeeView,
  AdminTellerBudEmployeesError,
  AdminTellerBudEmployeesErrorKind,
  CreateAdminTellerBudEmployeeResponse,
  GetAdminTellerBudEmployeeResponse,
  ListAdminTellerBudEmployeeHistoryResponse,
  ListAdminTellerBudEmployeesResponse,
  MutateAdminTellerBudEmployeeStatusResponse,
} from '../types/adminTellerBudEmployees';
import {
  ADMIN_TELLERBUD_EMPLOYEE_ID_PATTERN,
  ADMIN_TELLERBUD_EMPLOYEE_IDEMPOTENCY_KEY_PATTERN,
  ADMIN_TELLERBUD_EMPLOYEE_PHONE_PATTERN,
  ADMIN_TELLERBUD_EMPLOYEE_STATUSES,
  MAX_ADMIN_TELLERBUD_EMPLOYEE_HISTORY_PAGE_TOKEN_LENGTH,
  MAX_ADMIN_TELLERBUD_EMPLOYEE_JOB_TITLE_LENGTH,
  MAX_ADMIN_TELLERBUD_EMPLOYEE_NAME_LENGTH,
  MAX_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE,
} from '../types/adminTellerBudEmployees';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 31 || code === 127) return true;
  }
  return false;
}

function readNullableString(
  value: unknown,
  field: string,
  errorKind: AdminTellerBudEmployeesErrorKind
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw {
      kind: errorKind,
      message: `Employee response field ${field} was invalid.`,
    } satisfies AdminTellerBudEmployeesError;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function isAdminTellerBudEmployeeStatus(
  value: unknown
): value is AdminTellerBudEmployeeStatus {
  return (
    typeof value === 'string' &&
    (ADMIN_TELLERBUD_EMPLOYEE_STATUSES as readonly string[]).includes(value)
  );
}

export function adminTellerBudEmployeesErrorMessage(
  kind: AdminTellerBudEmployeesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to manage TellerBud employees.';
    case 'permission':
      return 'This account is not authorised to manage TellerBud employees.';
    case 'not_found':
      return 'TellerBud employee was not found.';
    case 'already_exists':
      return 'This phone or Auth account is already bound to another TellerBud employee.';
    case 'failed_precondition':
      return 'This TellerBud employee request cannot be completed in the current state.';
    case 'invalid_argument':
      return 'Invalid TellerBud employee request.';
    case 'aborted':
      return 'TellerBud employee data changed while the request was in progress. Refresh before trying again.';
    case 'ambiguous':
      return 'The employee change could not be confirmed. Refresh and verify the result before retrying.';
    case 'service_unavailable':
      return 'TellerBud employee service is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to complete this TellerBud employee request right now.';
  }
}

export function isAdminTellerBudEmployeesError(
  value: unknown
): value is AdminTellerBudEmployeesError {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'kind' in value &&
      'message' in value &&
      typeof (value as AdminTellerBudEmployeesError).message === 'string'
  );
}

export function mapAdminTellerBudEmployeesError(
  err: unknown,
  options?: { mutation?: boolean }
): AdminTellerBudEmployeesError {
  if (isAdminTellerBudEmployeesError(err)) {
    return err;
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

  const kindMap: Record<string, AdminTellerBudEmployeesErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'already-exists': 'already_exists',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    aborted: 'aborted',
  };

  if (kindMap[normalized]) {
    const kind = kindMap[normalized];
    return {
      kind,
      code: normalized,
      message:
        messageFromServer || adminTellerBudEmployeesErrorMessage(kind),
    };
  }

  const ambiguousCodes = new Set([
    'unavailable',
    'internal',
    'deadline-exceeded',
    'resource-exhausted',
    'cancelled',
    'unknown',
    '',
  ]);

  if (options?.mutation && ambiguousCodes.has(normalized)) {
    return {
      kind: 'ambiguous',
      code: normalized || code || undefined,
      message: adminTellerBudEmployeesErrorMessage('ambiguous'),
      needsRefresh: true,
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
      message: adminTellerBudEmployeesErrorMessage('service_unavailable'),
    };
  }

  return {
    kind: 'unknown',
    code: normalized || code || undefined,
    message:
      messageFromServer || adminTellerBudEmployeesErrorMessage('unknown'),
  };
}

export function assertAdminTellerBudEmployeeId(value: unknown): string {
  const executiveId = typeof value === 'string' ? value.trim() : '';
  if (!ADMIN_TELLERBUD_EMPLOYEE_ID_PATTERN.test(executiveId)) {
    throw {
      kind: 'invalid_argument',
      message: 'executiveId must be a TB-EMP-###### public id.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return executiveId;
}

export function normalizeAdminTellerBudEmployeePageSize(
  pageSize: number | undefined,
  defaultSize: number
): number {
  if (pageSize === undefined) return defaultSize;
  if (
    typeof pageSize !== 'number' ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > MAX_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE
  ) {
    throw {
      kind: 'invalid_argument',
      message: `pageSize must be an integer from 1 to ${MAX_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE}.`,
    } satisfies AdminTellerBudEmployeesError;
  }
  return pageSize;
}

export function normalizeAdminTellerBudEmployeePageToken(
  pageToken: string | null | undefined,
  options?: { maxLength?: number }
): string | null {
  if (pageToken === undefined || pageToken === null) return null;
  if (typeof pageToken !== 'string' || pageToken.trim() === '') {
    throw {
      kind: 'invalid_argument',
      message: 'pageToken must be a non-empty string when provided.',
    } satisfies AdminTellerBudEmployeesError;
  }
  const trimmed = pageToken.trim();
  if (options?.maxLength !== undefined && trimmed.length > options.maxLength) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid pageToken.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return trimmed;
}

export function normalizeAdminTellerBudEmployeeListStatus(
  status: unknown
): AdminTellerBudEmployeeStatus | null {
  if (status === undefined || status === null) return null;
  if (!isAdminTellerBudEmployeeStatus(status)) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be active, inactive, or provisioning.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return status;
}

export function normalizeAdminTellerBudEmployeeName(value: unknown): string {
  if (typeof value !== 'string') {
    throw {
      kind: 'invalid_argument',
      message: 'name is required.',
    } satisfies AdminTellerBudEmployeesError;
  }
  const name = value.trim();
  if (
    name === '' ||
    name.length > MAX_ADMIN_TELLERBUD_EMPLOYEE_NAME_LENGTH ||
    hasControlCharacter(name)
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'name must be 1 to 120 characters without control characters.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return name;
}

export function normalizeAdminTellerBudEmployeePhone(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !ADMIN_TELLERBUD_EMPLOYEE_PHONE_PATTERN.test(value)
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'phoneE164 must be +260 followed by exactly nine digits.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return value;
}

export function normalizeAdminTellerBudEmployeeJobTitle(
  value: unknown
): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw {
      kind: 'invalid_argument',
      message: 'jobTitle must be a string when provided.',
    } satisfies AdminTellerBudEmployeesError;
  }
  const title = value.trim();
  if (title === '') return null;
  if (
    title.length > MAX_ADMIN_TELLERBUD_EMPLOYEE_JOB_TITLE_LENGTH ||
    hasControlCharacter(title)
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'jobTitle must be at most 80 characters without control characters.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return title;
}

export function assertAdminTellerBudEmployeeIdempotencyKey(
  value: unknown
): string {
  if (
    typeof value !== 'string' ||
    !ADMIN_TELLERBUD_EMPLOYEE_IDEMPOTENCY_KEY_PATTERN.test(value)
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'idempotencyKey must be 8 to 128 URL-safe characters.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return value;
}

export function generateAdminTellerBudEmployeeIdempotencyKey(): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
  return `tbemp_${uuid}`.slice(0, 128);
}

export function adminTellerBudEmployeeCreateFingerprint(input: {
  name: string;
  phoneE164: string;
  jobTitle: string | null;
}): string {
  return [input.name, input.phoneE164, input.jobTitle ?? ''].join('\u001f');
}

export function parseAdminTellerBudEmployeeView(
  value: unknown,
  errorKind: AdminTellerBudEmployeesErrorKind = 'service_unavailable'
): AdminTellerBudEmployeeView {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: errorKind,
      message: 'Employee payload was malformed.',
    } satisfies AdminTellerBudEmployeesError;
  }
  const executiveId = asTrimmedString(root.executiveId);
  const name = asTrimmedString(root.name);
  if (!ADMIN_TELLERBUD_EMPLOYEE_ID_PATTERN.test(executiveId) || !name) {
    throw {
      kind: errorKind,
      message: 'Employee response was missing required identity fields.',
    } satisfies AdminTellerBudEmployeesError;
  }
  if (!isAdminTellerBudEmployeeStatus(root.status)) {
    throw {
      kind: errorKind,
      message: 'Employee response had an invalid status.',
    } satisfies AdminTellerBudEmployeesError;
  }
  if (typeof root.authLinked !== 'boolean') {
    throw {
      kind: errorKind,
      message: 'Employee response was missing authLinked.',
    } satisfies AdminTellerBudEmployeesError;
  }
  if (
    root.jobTitle !== null &&
    root.jobTitle !== undefined &&
    typeof root.jobTitle !== 'string'
  ) {
    throw {
      kind: errorKind,
      message: 'Employee response had an invalid jobTitle.',
    } satisfies AdminTellerBudEmployeesError;
  }

  return {
    executiveId,
    name,
    jobTitle: readNullableString(root.jobTitle, 'jobTitle', errorKind),
    status: root.status,
    phoneE164: readNullableString(root.phoneE164, 'phoneE164', errorKind),
    authLinked: root.authLinked,
    createdAt: readNullableString(root.createdAt, 'createdAt', errorKind),
    updatedAt: readNullableString(root.updatedAt, 'updatedAt', errorKind),
  };
}

function parseNextPageToken(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw {
      kind: 'service_unavailable',
      message: 'Employee response had an invalid nextPageToken.',
    } satisfies AdminTellerBudEmployeesError;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function parseListAdminTellerBudEmployeesResponse(
  data: unknown
): ListAdminTellerBudEmployeesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.employees)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid TellerBud employee list response.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return {
    employees: root.employees.map((item) =>
      parseAdminTellerBudEmployeeView(item)
    ),
    nextPageToken: parseNextPageToken(root.nextPageToken),
  };
}

export function parseGetAdminTellerBudEmployeeResponse(
  data: unknown
): GetAdminTellerBudEmployeeResponse {
  const root = asRecord(data);
  if (!root || root.employee === undefined) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid TellerBud employee response.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return {
    employee: parseAdminTellerBudEmployeeView(root.employee),
  };
}

export function parseAdminTellerBudEmployeeHistoryEvent(
  value: unknown
): AdminTellerBudEmployeeHistoryEvent {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Employee history event was malformed.',
    } satisfies AdminTellerBudEmployeesError;
  }
  const eventId = asTrimmedString(root.eventId);
  const action = asTrimmedString(root.action);
  const actorUid = asTrimmedString(root.actorUid);
  const occurredAt = asTrimmedString(root.occurredAt);
  if (!eventId || !action || !actorUid || !occurredAt) {
    throw {
      kind: 'service_unavailable',
      message: 'Employee history event was missing required fields.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return {
    eventId,
    action,
    actorUid,
    occurredAt,
    previousStatus: readNullableString(
      root.previousStatus,
      'previousStatus',
      'service_unavailable'
    ),
    newStatus: readNullableString(
      root.newStatus,
      'newStatus',
      'service_unavailable'
    ),
  };
}

export function parseListAdminTellerBudEmployeeHistoryResponse(
  data: unknown
): ListAdminTellerBudEmployeeHistoryResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.events)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid TellerBud employee history response.',
    } satisfies AdminTellerBudEmployeesError;
  }
  return {
    events: root.events.map((item) =>
      parseAdminTellerBudEmployeeHistoryEvent(item)
    ),
    nextPageToken: parseNextPageToken(root.nextPageToken),
  };
}

export function parseCreateAdminTellerBudEmployeeResponse(
  data: unknown
): CreateAdminTellerBudEmployeeResponse {
  const root = asRecord(data);
  if (!root || root.employee === undefined || typeof root.created !== 'boolean') {
    throw {
      kind: 'ambiguous',
      message: 'Create response was missing required fields.',
      needsRefresh: true,
    } satisfies AdminTellerBudEmployeesError;
  }
  return {
    employee: parseAdminTellerBudEmployeeView(root.employee, 'ambiguous'),
    created: root.created,
  };
}

export function parseMutateAdminTellerBudEmployeeStatusResponse(
  data: unknown
): MutateAdminTellerBudEmployeeStatusResponse {
  const root = asRecord(data);
  if (!root || root.employee === undefined || typeof root.changed !== 'boolean') {
    throw {
      kind: 'ambiguous',
      message: 'Employee status response was missing required fields.',
      needsRefresh: true,
    } satisfies AdminTellerBudEmployeesError;
  }
  return {
    employee: parseAdminTellerBudEmployeeView(root.employee, 'ambiguous'),
    changed: root.changed,
  };
}

export function reconcileAdminTellerBudEmployeeStatus(
  reloaded: Pick<AdminTellerBudEmployeeView, 'status'>,
  targetStatus: Extract<AdminTellerBudEmployeeStatus, 'active' | 'inactive'>
): 'applied' | 'unchanged' | 'conflict' {
  if (reloaded.status === targetStatus) return 'applied';
  if (reloaded.status === 'active' || reloaded.status === 'inactive') {
    return 'unchanged';
  }
  return 'conflict';
}

export function findCreatedAdminTellerBudEmployee(
  employees: AdminTellerBudEmployeeView[],
  input: { name: string; phoneE164: string }
): AdminTellerBudEmployeeView | null {
  const matches = employees.filter(
    (employee) =>
      employee.phoneE164 === input.phoneE164 && employee.name === input.name
  );
  if (matches.length !== 1) return null;
  return matches[0];
}

export { MAX_ADMIN_TELLERBUD_EMPLOYEE_HISTORY_PAGE_TOKEN_LENGTH };
