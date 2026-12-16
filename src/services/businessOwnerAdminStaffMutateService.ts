import { httpsCallable } from 'firebase/functions';
import {
  isValidOwnerBusinessAdminPasscode,
  mapBusinessStaffError,
  normalizeOwnerBusinessAdminEditEmail,
  normalizeOwnerBusinessAdminEditPhone,
  parseResetBusinessAdminStaffPasscodeResponse,
  parseSetBusinessAdminStaffStatusResponse,
  parseUpdateBusinessAdminStaffResponse,
} from '../auth/businessStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessStaffError,
  BusinessStaffListItem,
  ResetBusinessAdminStaffPasscodeInput,
  ResetBusinessAdminStaffPasscodeResponse,
  SetBusinessAdminStaffStatusInput,
  SetBusinessAdminStaffStatusResponse,
  UpdateBusinessAdminStaffInput,
  UpdateBusinessAdminStaffResponse,
} from '../types/businessStaff';
import {
  BUSINESS_ADMIN_STAFF_ID_PATTERN,
  BUSINESS_STAFF_NAME_MAX_LENGTH,
} from '../types/businessStaff';
import { listAllBusinessStaff } from './businessStaffService';

async function assertSignedInOwnerSession(actionLabel: string): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: `Firebase is not configured. ${actionLabel} requires a live Business Owner session.`,
    } satisfies BusinessStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: `Sign in as an active Business Owner to ${actionLabel}.`,
      code: 'unauthenticated',
    } satisfies BusinessStaffError;
  }
}

function assertBusinessAdminStaffId(staffId: string): string {
  const trimmed = staffId.trim();
  if (!BUSINESS_ADMIN_STAFF_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message:
        'staffId must be a canonical Business Admin Staff ID (TB-BAD-######).',
    } satisfies BusinessStaffError;
  }
  return trimmed;
}

function assertOptionalExpectedProfileVersion(
  value: number | null | undefined
): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Number.isSafeInteger(value) || value < 0) {
    throw {
      kind: 'invalid_argument',
      message:
        'expectedProfileVersion must be a non-negative integer when provided.',
    } satisfies BusinessStaffError;
  }
  return value;
}

function readRequiredName(value: string, field: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > BUSINESS_STAFF_NAME_MAX_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `${field} is required (max ${BUSINESS_STAFF_NAME_MAX_LENGTH} characters).`,
    } satisfies BusinessStaffError;
  }
  return trimmed;
}

/**
 * Reload one Business Admin from Owner listBusinessStaff pages.
 * No dedicated getBusinessStaff callable — never invent a row.
 */
export async function reloadBusinessAdminStaff(
  staffId: string
): Promise<BusinessStaffListItem> {
  const id = assertBusinessAdminStaffId(staffId);
  const staff = await listAllBusinessStaff({ role: 'business_admin' });
  const found = staff.find((row) => row.staffId === id);
  if (!found) {
    throw {
      kind: 'not_found',
      message: 'Staff or business was not found.',
    } satisfies BusinessStaffError;
  }
  return found;
}

/**
 * Business Owner: `updateBusinessAdminStaff` (us-central1).
 * Never uses BA-authenticated mutators or Agent mutate callables.
 */
export async function updateBusinessAdminStaff(
  input: UpdateBusinessAdminStaffInput
): Promise<UpdateBusinessAdminStaffResponse> {
  const staffId = assertBusinessAdminStaffId(input.staffId);
  const firstName = readRequiredName(input.firstName, 'firstName');
  const lastName = readRequiredName(input.lastName, 'lastName');
  const emailResult = normalizeOwnerBusinessAdminEditEmail(input.email);
  if (emailResult.ok === false) {
    throw {
      kind: 'invalid_argument',
      message: emailResult.message,
    } satisfies BusinessStaffError;
  }
  const phoneRaw =
    input.phone === undefined || input.phone === null ? '' : String(input.phone);
  const phoneResult = normalizeOwnerBusinessAdminEditPhone(phoneRaw);
  if (phoneResult.ok === false) {
    throw {
      kind: 'invalid_argument',
      message: phoneResult.message,
    } satisfies BusinessStaffError;
  }

  const payload: Record<string, unknown> = {
    staffId,
    firstName,
    lastName,
    email: emailResult.email,
    phone: phoneResult.phone,
  };
  const expected = assertOptionalExpectedProfileVersion(
    input.expectedProfileVersion
  );
  if (expected !== undefined) {
    payload.expectedProfileVersion = expected;
  }

  try {
    await assertSignedInOwnerSession('edit Business Admin staff');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateBusinessAdminStaff'
    );
    const result = await callable(payload);
    return parseUpdateBusinessAdminStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `setBusinessAdminStaffStatus` (us-central1).
 * Active ↔ Inactive only — never Suspended.
 */
export async function setBusinessAdminStaffStatus(
  input: SetBusinessAdminStaffStatusInput
): Promise<SetBusinessAdminStaffStatusResponse> {
  const staffId = assertBusinessAdminStaffId(input.staffId);
  if (input.status !== 'Active' && input.status !== 'Inactive') {
    throw {
      kind: 'invalid_argument',
      message: 'status must be Active or Inactive.',
    } satisfies BusinessStaffError;
  }

  const payload: Record<string, unknown> = {
    staffId,
    status: input.status,
  };
  const reason = input.reason?.trim();
  if (reason) {
    payload.reason = reason;
  }
  const expected = assertOptionalExpectedProfileVersion(
    input.expectedProfileVersion
  );
  if (expected !== undefined) {
    payload.expectedProfileVersion = expected;
  }

  try {
    await assertSignedInOwnerSession('change Business Admin status');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'setBusinessAdminStaffStatus'
    );
    const result = await callable(payload);
    return parseSetBusinessAdminStaffStatusResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `resetBusinessAdminStaffPasscode` (us-central1).
 * 5–12 digit BA passcode only — never Agent 4-digit rules.
 * Never returns or logs the passcode. Reason is required.
 */
export async function resetBusinessAdminStaffPasscode(
  input: ResetBusinessAdminStaffPasscodeInput
): Promise<ResetBusinessAdminStaffPasscodeResponse> {
  const staffId = assertBusinessAdminStaffId(input.staffId);
  const newPasscode = String(input.newPasscode ?? '');
  if (!isValidOwnerBusinessAdminPasscode(newPasscode)) {
    throw {
      kind: 'invalid_argument',
      message: 'newPasscode must be 5–12 digits.',
    } satisfies BusinessStaffError;
  }
  const reason = input.reason.trim().replace(/\s+/g, ' ');
  if (!reason) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is required.',
    } satisfies BusinessStaffError;
  }
  if (reason.length > 500) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is too long.',
    } satisfies BusinessStaffError;
  }

  const payload: Record<string, unknown> = {
    staffId,
    newPasscode,
    reason,
  };
  const expected = assertOptionalExpectedProfileVersion(
    input.expectedProfileVersion
  );
  if (expected !== undefined) {
    payload.expectedProfileVersion = expected;
  }

  try {
    await assertSignedInOwnerSession('reset Business Admin passcode');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'resetBusinessAdminStaffPasscode'
    );
    const result = await callable(payload);
    return parseResetBusinessAdminStaffPasscodeResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}
