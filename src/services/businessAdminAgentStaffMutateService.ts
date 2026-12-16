import { httpsCallable } from 'firebase/functions';
import {
  isValidBaAgentFourDigitPasscode,
  mapBusinessAdminStaffError,
  normalizeBaAgentEditEmail,
  normalizeBaAgentEditPhone,
  parseResetBusinessAdminAgentStaffPasscodeResponse,
  parseSetBusinessAdminAgentStaffStatusResponse,
  parseUpdateBusinessAdminAgentStaffResponse,
} from '../auth/businessAdminStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminStaffError,
  ResetBusinessAdminAgentStaffPasscodeInput,
  ResetBusinessAdminAgentStaffPasscodeResponse,
  SetBusinessAdminAgentStaffStatusInput,
  SetBusinessAdminAgentStaffStatusResponse,
  UpdateBusinessAdminAgentStaffInput,
  UpdateBusinessAdminAgentStaffResponse,
} from '../types/businessAdminStaff';
import {
  BA_AGENT_STAFF_ID_PATTERN,
  BA_STAFF_NAME_MAX_LENGTH,
  BA_STAFF_STATUS_ACTIVE,
  BA_STAFF_STATUS_INACTIVE,
} from '../types/businessAdminStaff';

async function assertSignedInBusinessAdminSession(
  actionLabel: string
): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: `Firebase is not configured. ${actionLabel} requires a live Business Admin session.`,
    } satisfies BusinessAdminStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: `Sign in as an active Business Admin to ${actionLabel}.`,
      code: 'unauthenticated',
    } satisfies BusinessAdminStaffError;
  }
}

function assertAgentStaffId(staffId: string): string {
  const trimmed = staffId.trim();
  if (!BA_AGENT_STAFF_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Agent Staff ID (TB-AGT-######).',
    } satisfies BusinessAdminStaffError;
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
    } satisfies BusinessAdminStaffError;
  }
  return value;
}

function readRequiredName(value: string, field: string): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (!trimmed || trimmed.length > BA_STAFF_NAME_MAX_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: `${field} is required (max ${BA_STAFF_NAME_MAX_LENGTH} characters).`,
    } satisfies BusinessAdminStaffError;
  }
  return trimmed;
}

/**
 * Business Admin: `updateBusinessAdminAgentStaff` (us-central1).
 * Name/contact only — never role, status, booth, or Auth.
 */
export async function updateBusinessAdminAgentStaff(
  input: UpdateBusinessAdminAgentStaffInput
): Promise<UpdateBusinessAdminAgentStaffResponse> {
  const staffId = assertAgentStaffId(input.staffId);
  const firstName = readRequiredName(input.firstName, 'firstName');
  const lastName = readRequiredName(input.lastName, 'lastName');
  const emailResult = normalizeBaAgentEditEmail(input.email);
  if (emailResult.ok === false) {
    throw {
      kind: 'invalid_argument',
      message: emailResult.message,
    } satisfies BusinessAdminStaffError;
  }
  const phoneRaw =
    input.phone === undefined || input.phone === null ? '' : String(input.phone);
  const phoneResult = normalizeBaAgentEditPhone(phoneRaw);
  if (phoneResult.ok === false) {
    throw {
      kind: 'invalid_argument',
      message: phoneResult.message,
    } satisfies BusinessAdminStaffError;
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
    await assertSignedInBusinessAdminSession('edit Agent staff');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateBusinessAdminAgentStaff'
    );
    const result = await callable(payload);
    return parseUpdateBusinessAdminAgentStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}

/**
 * Business Admin: `setBusinessAdminAgentStaffStatus` (us-central1).
 * Active ↔ Inactive only — never Suspended.
 */
export async function setBusinessAdminAgentStaffStatus(
  input: SetBusinessAdminAgentStaffStatusInput
): Promise<SetBusinessAdminAgentStaffStatusResponse> {
  const staffId = assertAgentStaffId(input.staffId);
  if (
    input.status !== BA_STAFF_STATUS_ACTIVE &&
    input.status !== BA_STAFF_STATUS_INACTIVE
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be Active or Inactive.',
    } satisfies BusinessAdminStaffError;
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
    await assertSignedInBusinessAdminSession('change Agent status');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'setBusinessAdminAgentStaffStatus'
    );
    const result = await callable(payload);
    return parseSetBusinessAdminAgentStaffStatusResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}

/**
 * Business Admin: `resetBusinessAdminAgentStaffPasscode` (us-central1).
 * Never returns or logs the passcode. Reason is required.
 */
export async function resetBusinessAdminAgentStaffPasscode(
  input: ResetBusinessAdminAgentStaffPasscodeInput
): Promise<ResetBusinessAdminAgentStaffPasscodeResponse> {
  const staffId = assertAgentStaffId(input.staffId);
  const newPasscode = String(input.newPasscode ?? '');
  if (!isValidBaAgentFourDigitPasscode(newPasscode)) {
    throw {
      kind: 'invalid_argument',
      message: 'newPasscode must be exactly four digits.',
    } satisfies BusinessAdminStaffError;
  }
  const reason = input.reason.trim().replace(/\s+/g, ' ');
  if (!reason) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is required.',
    } satisfies BusinessAdminStaffError;
  }
  if (reason.length > 500) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is too long.',
    } satisfies BusinessAdminStaffError;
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
    await assertSignedInBusinessAdminSession('reset Agent passcode');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'resetBusinessAdminAgentStaffPasscode'
    );
    const result = await callable(payload);
    return parseResetBusinessAdminAgentStaffPasscodeResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}
