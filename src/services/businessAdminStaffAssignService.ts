import { httpsCallable } from 'firebase/functions';
import {
  isValidBaAssignBoothId,
  isValidBaAssignStoreId,
  mapBusinessAdminStaffError,
  parseAssignBusinessAdminStaffToBoothResponse,
} from '../auth/businessAdminStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AssignBusinessAdminStaffToBoothInput,
  AssignBusinessAdminStaffToBoothResponse,
  BusinessAdminStaffError,
} from '../types/businessAdminStaff';
import { BA_AGENT_STAFF_ID_PATTERN } from '../types/businessAdminStaff';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent booth assignment requires a live Business Admin session.',
    } satisfies BusinessAdminStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to assign Agents to booths.',
      code: 'unauthenticated',
    } satisfies BusinessAdminStaffError;
  }
}

/**
 * Business Admin: `assignBusinessAdminStaffToBooth` (us-central1).
 * Assign or move an Active Agent. Never uses Owner assign callables or
 * organizationService. Never unassigns. expectedAssignmentVersion is sent
 * only when the caller supplies an authoritative non-negative integer.
 */
export async function assignBusinessAdminStaffToBooth(
  input: AssignBusinessAdminStaffToBoothInput
): Promise<AssignBusinessAdminStaffToBoothResponse> {
  const staffId = input.staffId.trim();
  const storeId = input.storeId.trim();
  const boothId = input.boothId.trim();

  if (!BA_AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Agent Staff ID (TB-AGT-######).',
    } satisfies BusinessAdminStaffError;
  }
  if (!isValidBaAssignStoreId(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessAdminStaffError;
  }
  if (!isValidBaAssignBoothId(boothId)) {
    throw {
      kind: 'invalid_argument',
      message: 'boothId must be a canonical Booth ID (TB-BTH-######).',
    } satisfies BusinessAdminStaffError;
  }

  const payload: Record<string, unknown> = {
    staffId,
    storeId,
    boothId,
  };

  if (
    input.expectedAssignmentVersion !== undefined &&
    input.expectedAssignmentVersion !== null
  ) {
    if (
      !Number.isSafeInteger(input.expectedAssignmentVersion) ||
      input.expectedAssignmentVersion < 0
    ) {
      throw {
        kind: 'invalid_argument',
        message:
          'expectedAssignmentVersion must be a non-negative integer when provided.',
      } satisfies BusinessAdminStaffError;
    }
    payload.expectedAssignmentVersion = input.expectedAssignmentVersion;
  }

  if (input.reason?.trim()) {
    payload.reason = input.reason.trim();
  }

  try {
    await assertSignedInBusinessAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'assignBusinessAdminStaffToBooth'
    );
    const result = await callable(payload);
    return parseAssignBusinessAdminStaffToBoothResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}
