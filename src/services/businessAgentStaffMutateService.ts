import { httpsCallable } from 'firebase/functions';
import {
  isValidOwnerAgentFourDigitPasscode,
  mapBusinessStaffError,
  normalizeOwnerAgentEditEmail,
  normalizeOwnerAgentEditPhone,
  parseResetBusinessAgentStaffPasscodeResponse,
  parseSetBusinessAgentStaffStatusResponse,
  parseUpdateBusinessAgentStaffResponse,
} from '../auth/businessStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessStaffError,
  BusinessStaffListItem,
  ResetBusinessAgentStaffPasscodeInput,
  ResetBusinessAgentStaffPasscodeResponse,
  SetBusinessAgentStaffStatusInput,
  SetBusinessAgentStaffStatusResponse,
  UpdateBusinessAgentStaffInput,
  UpdateBusinessAgentStaffResponse,
} from '../types/businessStaff';
import {
  AGENT_STAFF_ID_PATTERN,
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

function assertAgentStaffId(staffId: string): string {
  const trimmed = staffId.trim();
  if (!AGENT_STAFF_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Agent Staff ID (TB-AGT-######).',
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
 * Reload one Agent from Owner listBusinessStaff pages.
 * No dedicated getBusinessStaff callable — never invent a row.
 */
export async function reloadBusinessAgentStaff(
  staffId: string
): Promise<BusinessStaffListItem> {
  const id = assertAgentStaffId(staffId);
  const staff = await listAllBusinessStaff({ role: 'agent' });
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
 * Business Owner: `updateBusinessAgentStaff` (us-central1).
 * Never uses BA mutators or organizationService.
 */
export async function updateBusinessAgentStaff(
  input: UpdateBusinessAgentStaffInput
): Promise<UpdateBusinessAgentStaffResponse> {
  const staffId = assertAgentStaffId(input.staffId);
  const firstName = readRequiredName(input.firstName, 'firstName');
  const lastName = readRequiredName(input.lastName, 'lastName');
  const emailResult = normalizeOwnerAgentEditEmail(input.email);
  if (emailResult.ok === false) {
    throw {
      kind: 'invalid_argument',
      message: emailResult.message,
    } satisfies BusinessStaffError;
  }
  const phoneRaw =
    input.phone === undefined || input.phone === null ? '' : String(input.phone);
  const phoneResult = normalizeOwnerAgentEditPhone(phoneRaw);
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
    await assertSignedInOwnerSession('edit Agent staff');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateBusinessAgentStaff'
    );
    const result = await callable(payload);
    return parseUpdateBusinessAgentStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `setBusinessAgentStaffStatus` (us-central1).
 * Active ↔ Inactive only — never Suspended.
 */
export async function setBusinessAgentStaffStatus(
  input: SetBusinessAgentStaffStatusInput
): Promise<SetBusinessAgentStaffStatusResponse> {
  const staffId = assertAgentStaffId(input.staffId);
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
    await assertSignedInOwnerSession('change Agent status');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'setBusinessAgentStaffStatus'
    );
    const result = await callable(payload);
    return parseSetBusinessAgentStaffStatusResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `resetBusinessAgentStaffPasscode` (us-central1).
 * Never returns or logs the passcode. Reason is required.
 */
export async function resetBusinessAgentStaffPasscode(
  input: ResetBusinessAgentStaffPasscodeInput
): Promise<ResetBusinessAgentStaffPasscodeResponse> {
  const staffId = assertAgentStaffId(input.staffId);
  const newPasscode = String(input.newPasscode ?? '');
  if (!isValidOwnerAgentFourDigitPasscode(newPasscode)) {
    throw {
      kind: 'invalid_argument',
      message: 'newPasscode must be exactly four digits.',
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
    await assertSignedInOwnerSession('reset Agent passcode');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'resetBusinessAgentStaffPasscode'
    );
    const result = await callable(payload);
    return parseResetBusinessAgentStaffPasscodeResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}
