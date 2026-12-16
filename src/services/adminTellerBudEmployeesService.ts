import { httpsCallable } from 'firebase/functions';
import {
  adminTellerBudEmployeeCreateFingerprint,
  assertAdminTellerBudEmployeeId,
  assertAdminTellerBudEmployeeIdempotencyKey,
  findCreatedAdminTellerBudEmployee,
  generateAdminTellerBudEmployeeIdempotencyKey,
  mapAdminTellerBudEmployeesError,
  normalizeAdminTellerBudEmployeeJobTitle,
  normalizeAdminTellerBudEmployeeListStatus,
  normalizeAdminTellerBudEmployeeName,
  normalizeAdminTellerBudEmployeePageSize,
  normalizeAdminTellerBudEmployeePageToken,
  normalizeAdminTellerBudEmployeePhone,
  parseCreateAdminTellerBudEmployeeResponse,
  parseGetAdminTellerBudEmployeeResponse,
  parseListAdminTellerBudEmployeeHistoryResponse,
  parseListAdminTellerBudEmployeesResponse,
  parseMutateAdminTellerBudEmployeeStatusResponse,
  reconcileAdminTellerBudEmployeeStatus,
} from '../auth/adminTellerBudEmployees';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminTellerBudEmployeeMutationResult,
  AdminTellerBudEmployeeView,
  AdminTellerBudEmployeesError,
  CreateAdminTellerBudEmployeeRequest,
  CreateAdminTellerBudEmployeeResponse,
  GetAdminTellerBudEmployeeResponse,
  ListAdminTellerBudEmployeeHistoryRequest,
  ListAdminTellerBudEmployeeHistoryResponse,
  ListAdminTellerBudEmployeesRequest,
  ListAdminTellerBudEmployeesResponse,
  MutateAdminTellerBudEmployeeStatusResponse,
} from '../types/adminTellerBudEmployees';
import {
  ADMIN_TELLERBUD_EMPLOYEE_CALLABLES,
  DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE,
  MAX_ADMIN_TELLERBUD_EMPLOYEE_HISTORY_PAGE_TOKEN_LENGTH,
  MAX_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE,
} from '../types/adminTellerBudEmployees';

const pendingCreateKeys = new Map<string, string>();
const fingerprintByIdempotencyKey = new Map<string, string>();
const inFlightCreates = new Set<string>();
const inFlightStatusMutations = new Set<string>();

const CREATE_RECONCILE_PAGE_LIMIT = 40;

/** Test helper: clears remembered create keys and in-flight guards. */
export function resetAdminTellerBudEmployeeClientState(): void {
  pendingCreateKeys.clear();
  fingerprintByIdempotencyKey.clear();
  inFlightCreates.clear();
  inFlightStatusMutations.clear();
}

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. TellerBud employee management requires a live Super Admin session.',
    } satisfies AdminTellerBudEmployeesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to manage TellerBud employees.',
      code: 'unauthenticated',
    } satisfies AdminTellerBudEmployeesError;
  }
}

function rememberCreateKey(fingerprint: string, idempotencyKey: string): void {
  const existingFingerprint = fingerprintByIdempotencyKey.get(idempotencyKey);
  if (existingFingerprint && existingFingerprint !== fingerprint) {
    throw {
      kind: 'failed_precondition',
      message:
        'This idempotency key was already used with different employee details.',
    } satisfies AdminTellerBudEmployeesError;
  }
  pendingCreateKeys.set(fingerprint, idempotencyKey);
  fingerprintByIdempotencyKey.set(idempotencyKey, fingerprint);
}

function resolveCreateIdempotencyKey(
  fingerprint: string,
  supplied: string | undefined
): string {
  if (supplied !== undefined) {
    const idempotencyKey = assertAdminTellerBudEmployeeIdempotencyKey(supplied);
    rememberCreateKey(fingerprint, idempotencyKey);
    return idempotencyKey;
  }
  const pending = pendingCreateKeys.get(fingerprint);
  if (pending) return pending;
  const generated = generateAdminTellerBudEmployeeIdempotencyKey();
  rememberCreateKey(fingerprint, generated);
  return generated;
}

function forgetCreateKey(fingerprint: string, idempotencyKey: string): void {
  if (pendingCreateKeys.get(fingerprint) === idempotencyKey) {
    pendingCreateKeys.delete(fingerprint);
  }
}

async function invokeEmployeeCallable(
  name: string,
  payload: Record<string, unknown>
): Promise<unknown> {
  const callable = httpsCallable(getFirebaseFunctions(), name);
  const result = await callable(payload);
  return result.data;
}

/**
 * Super Admin: one page of `listAdminTellerBudEmployees`.
 * Includes active, inactive, and provisioning rows.
 */
export async function listAdminTellerBudEmployees(
  input?: ListAdminTellerBudEmployeesRequest
): Promise<ListAdminTellerBudEmployeesResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const pageSize = normalizeAdminTellerBudEmployeePageSize(
      input?.pageSize,
      DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    const pageToken = normalizeAdminTellerBudEmployeePageToken(input?.pageToken);
    if (pageToken) payload.pageToken = pageToken;
    const status = normalizeAdminTellerBudEmployeeListStatus(input?.status);
    if (status) payload.status = status;
    const data = await invokeEmployeeCallable(
      ADMIN_TELLERBUD_EMPLOYEE_CALLABLES.list,
      payload
    );
    return parseListAdminTellerBudEmployeesResponse(data);
  } catch (err) {
    throw mapAdminTellerBudEmployeesError(err);
  }
}

/**
 * Super Admin: one TellerBud employee (`getAdminTellerBudEmployee`).
 */
export async function getAdminTellerBudEmployee(
  executiveId: string
): Promise<GetAdminTellerBudEmployeeResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const id = assertAdminTellerBudEmployeeId(executiveId);
    const data = await invokeEmployeeCallable(
      ADMIN_TELLERBUD_EMPLOYEE_CALLABLES.get,
      { executiveId: id }
    );
    return parseGetAdminTellerBudEmployeeResponse(data);
  } catch (err) {
    throw mapAdminTellerBudEmployeesError(err);
  }
}

/**
 * Super Admin: paginated employee audit history, newest first.
 */
export async function listAdminTellerBudEmployeeHistory(
  input: ListAdminTellerBudEmployeeHistoryRequest
): Promise<ListAdminTellerBudEmployeeHistoryResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const executiveId = assertAdminTellerBudEmployeeId(input.executiveId);
    const pageSize = normalizeAdminTellerBudEmployeePageSize(
      input.pageSize,
      DEFAULT_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { executiveId, pageSize };
    const pageToken = normalizeAdminTellerBudEmployeePageToken(input.pageToken, {
      maxLength: MAX_ADMIN_TELLERBUD_EMPLOYEE_HISTORY_PAGE_TOKEN_LENGTH,
    });
    if (pageToken) payload.pageToken = pageToken;
    const data = await invokeEmployeeCallable(
      ADMIN_TELLERBUD_EMPLOYEE_CALLABLES.history,
      payload
    );
    return parseListAdminTellerBudEmployeeHistoryResponse(data);
  } catch (err) {
    throw mapAdminTellerBudEmployeesError(err);
  }
}

interface NormalizedCreateInput {
  name: string;
  phoneE164: string;
  jobTitle: string | null;
  includeJobTitle: boolean;
  idempotencyKey: string;
  fingerprint: string;
}

function normalizeCreateInput(
  input: CreateAdminTellerBudEmployeeRequest
): NormalizedCreateInput {
  const name = normalizeAdminTellerBudEmployeeName(input.name);
  const phoneE164 = normalizeAdminTellerBudEmployeePhone(input.phoneE164);
  const jobTitle = normalizeAdminTellerBudEmployeeJobTitle(input.jobTitle);
  const fingerprint = adminTellerBudEmployeeCreateFingerprint({
    name,
    phoneE164,
    jobTitle,
  });
  const idempotencyKey = resolveCreateIdempotencyKey(
    fingerprint,
    input.idempotencyKey
  );
  return {
    name,
    phoneE164,
    jobTitle,
    includeJobTitle: input.jobTitle !== undefined,
    idempotencyKey,
    fingerprint,
  };
}

function buildCreatePayload(
  input: NormalizedCreateInput
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: input.name,
    phoneE164: input.phoneE164,
    idempotencyKey: input.idempotencyKey,
  };
  if (input.includeJobTitle) {
    payload.jobTitle = input.jobTitle;
  }
  return payload;
}

/**
 * Super Admin: create a TellerBud employee.
 * Reuses the same idempotency key for retries of the same name, phone, and job title.
 * Does not automatically resubmit after an ambiguous outcome.
 */
export async function createAdminTellerBudEmployee(
  input: CreateAdminTellerBudEmployeeRequest
): Promise<CreateAdminTellerBudEmployeeResponse> {
  let normalized: NormalizedCreateInput | null = null;
  try {
    await assertSignedInSuperAdminSession();
    normalized = normalizeCreateInput(input);
    if (inFlightCreates.has(normalized.fingerprint)) {
      throw {
        kind: 'failed_precondition',
        message:
          'A create for these employee details is already in progress. Wait for it to finish before retrying.',
        idempotencyKey: normalized.idempotencyKey,
      } satisfies AdminTellerBudEmployeesError;
    }
    inFlightCreates.add(normalized.fingerprint);
    try {
      const data = await invokeEmployeeCallable(
        ADMIN_TELLERBUD_EMPLOYEE_CALLABLES.create,
        buildCreatePayload(normalized)
      );
      const parsed = parseCreateAdminTellerBudEmployeeResponse(data);
      forgetCreateKey(normalized.fingerprint, normalized.idempotencyKey);
      return parsed;
    } finally {
      inFlightCreates.delete(normalized.fingerprint);
    }
  } catch (err) {
    const mapped = mapAdminTellerBudEmployeesError(err, { mutation: true });
    if (normalized && mapped.kind === 'ambiguous') {
      throw {
        ...mapped,
        idempotencyKey: normalized.idempotencyKey,
        needsRefresh: true,
      } satisfies AdminTellerBudEmployeesError;
    }
    throw mapped;
  }
}

async function listEmployeesForCreateReconcile(): Promise<
  AdminTellerBudEmployeeView[]
> {
  const employees: AdminTellerBudEmployeeView[] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < CREATE_RECONCILE_PAGE_LIMIT; page += 1) {
    const result = await listAdminTellerBudEmployees({
      pageSize: MAX_ADMIN_TELLERBUD_EMPLOYEES_PAGE_SIZE,
      pageToken,
    });
    employees.push(...result.employees);
    if (!result.nextPageToken) break;
    pageToken = result.nextPageToken;
  }
  return employees;
}

/**
 * Create with read reconciliation after an ambiguous outcome.
 * Does not issue a second create call.
 */
export async function createAdminTellerBudEmployeeWithReconcile(
  input: CreateAdminTellerBudEmployeeRequest
): Promise<
  AdminTellerBudEmployeeMutationResult<CreateAdminTellerBudEmployeeResponse>
> {
  let idempotencyKey: string | undefined;
  let normalized: {
    name: string;
    phoneE164: string;
    jobTitle: string | null;
  } | null = null;
  try {
    const name = normalizeAdminTellerBudEmployeeName(input.name);
    const phoneE164 = normalizeAdminTellerBudEmployeePhone(input.phoneE164);
    const jobTitle = normalizeAdminTellerBudEmployeeJobTitle(input.jobTitle);
    normalized = { name, phoneE164, jobTitle };
    const fingerprint = adminTellerBudEmployeeCreateFingerprint(normalized);
    idempotencyKey = resolveCreateIdempotencyKey(
      fingerprint,
      input.idempotencyKey
    );
    const result = await createAdminTellerBudEmployee({
      ...input,
      name,
      phoneE164,
      jobTitle: input.jobTitle !== undefined ? jobTitle : undefined,
      idempotencyKey,
    });
    return { ok: true, result };
  } catch (err) {
    const mapped = mapAdminTellerBudEmployeesError(err, { mutation: true });
    const key = mapped.idempotencyKey || idempotencyKey;
    if (mapped.kind !== 'ambiguous' || !normalized) {
      return {
        ok: false,
        error: key ? { ...mapped, idempotencyKey: key } : mapped,
        idempotencyKey: key,
      };
    }
    try {
      const employees = await listEmployeesForCreateReconcile();
      const match = findCreatedAdminTellerBudEmployee(employees, normalized);
      if (match?.status === 'active') {
        if (key) {
          forgetCreateKey(
            adminTellerBudEmployeeCreateFingerprint(normalized),
            key
          );
        }
        return {
          ok: true,
          reconciled: true,
          result: { employee: match, created: false },
        };
      }
      return {
        ok: false,
        needsRefresh: true,
        idempotencyKey: key,
        error: {
          ...mapped,
          idempotencyKey: key,
          needsRefresh: true,
          message:
            match?.status === 'provisioning'
              ? 'Employee create is still provisioning. Refresh, then retry with the same idempotency key if needed.'
              : mapped.message,
        },
      };
    } catch {
      return {
        ok: false,
        needsRefresh: true,
        idempotencyKey: key,
        error: {
          ...mapped,
          idempotencyKey: key,
          needsRefresh: true,
        },
      };
    }
  }
}

async function mutateAdminTellerBudEmployeeStatus(
  executiveId: string,
  callableName: string
): Promise<MutateAdminTellerBudEmployeeStatusResponse> {
  await assertSignedInSuperAdminSession();
  const id = assertAdminTellerBudEmployeeId(executiveId);
  const flightKey = `${callableName}:${id}`;
  if (inFlightStatusMutations.has(flightKey)) {
    throw {
      kind: 'failed_precondition',
      message:
        'A status change for this TellerBud employee is already in progress.',
    } satisfies AdminTellerBudEmployeesError;
  }
  inFlightStatusMutations.add(flightKey);
  try {
    const data = await invokeEmployeeCallable(callableName, {
      executiveId: id,
    });
    return parseMutateAdminTellerBudEmployeeStatusResponse(data);
  } finally {
    inFlightStatusMutations.delete(flightKey);
  }
}

/**
 * Super Admin: deactivate an active TellerBud employee.
 * Does not automatically resubmit after an ambiguous outcome.
 */
export async function deactivateAdminTellerBudEmployee(
  executiveId: string
): Promise<MutateAdminTellerBudEmployeeStatusResponse> {
  try {
    return await mutateAdminTellerBudEmployeeStatus(
      executiveId,
      ADMIN_TELLERBUD_EMPLOYEE_CALLABLES.deactivate
    );
  } catch (err) {
    throw mapAdminTellerBudEmployeesError(err, { mutation: true });
  }
}

/**
 * Super Admin: reactivate an inactive TellerBud employee.
 * Does not automatically resubmit after an ambiguous outcome.
 */
export async function reactivateAdminTellerBudEmployee(
  executiveId: string
): Promise<MutateAdminTellerBudEmployeeStatusResponse> {
  try {
    return await mutateAdminTellerBudEmployeeStatus(
      executiveId,
      ADMIN_TELLERBUD_EMPLOYEE_CALLABLES.reactivate
    );
  } catch (err) {
    throw mapAdminTellerBudEmployeesError(err, { mutation: true });
  }
}

async function reconcileStatusMutation(
  executiveId: string,
  targetStatus: 'active' | 'inactive',
  mapped: AdminTellerBudEmployeesError
): Promise<
  AdminTellerBudEmployeeMutationResult<MutateAdminTellerBudEmployeeStatusResponse>
> {
  try {
    const reread = await getAdminTellerBudEmployee(executiveId);
    const outcome = reconcileAdminTellerBudEmployeeStatus(
      reread.employee,
      targetStatus
    );
    if (outcome === 'applied') {
      return {
        ok: true,
        reconciled: true,
        result: { employee: reread.employee, changed: false },
      };
    }
    return {
      ok: false,
      needsRefresh: true,
      error: {
        ...mapped,
        needsRefresh: true,
        message:
          outcome === 'unchanged'
            ? 'Employee status change was not confirmed. Refresh and try again if still needed.'
            : mapped.message,
      },
    };
  } catch {
    return {
      ok: false,
      needsRefresh: true,
      error: { ...mapped, needsRefresh: true },
    };
  }
}

/**
 * Deactivate with reread reconciliation after an ambiguous outcome.
 * Does not resubmit the mutation.
 */
export async function deactivateAdminTellerBudEmployeeWithReconcile(
  executiveId: string
): Promise<
  AdminTellerBudEmployeeMutationResult<MutateAdminTellerBudEmployeeStatusResponse>
> {
  try {
    const result = await deactivateAdminTellerBudEmployee(executiveId);
    return { ok: true, result };
  } catch (err) {
    const mapped = mapAdminTellerBudEmployeesError(err, { mutation: true });
    if (mapped.kind !== 'ambiguous') {
      return { ok: false, error: mapped };
    }
    return reconcileStatusMutation(executiveId, 'inactive', mapped);
  }
}

/**
 * Reactivate with reread reconciliation after an ambiguous outcome.
 * Does not resubmit the mutation.
 */
export async function reactivateAdminTellerBudEmployeeWithReconcile(
  executiveId: string
): Promise<
  AdminTellerBudEmployeeMutationResult<MutateAdminTellerBudEmployeeStatusResponse>
> {
  try {
    const result = await reactivateAdminTellerBudEmployee(executiveId);
    return { ok: true, result };
  } catch (err) {
    const mapped = mapAdminTellerBudEmployeesError(err, { mutation: true });
    if (mapped.kind !== 'ambiguous') {
      return { ok: false, error: mapped };
    }
    return reconcileStatusMutation(executiveId, 'active', mapped);
  }
}
