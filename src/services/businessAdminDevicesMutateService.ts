import { httpsCallable } from 'firebase/functions';
import {
  isEligibleBaDeviceAssignAgent,
  mapBusinessAdminDevicesError,
  parseAssignBusinessAdminDeviceToAgentResponse,
  parseReassignBusinessAdminDeviceToAgentResponse,
  parseUnmapBusinessAdminDeviceResponse,
} from '../auth/businessAdminDevices';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AssignBusinessAdminDeviceToAgentInput,
  AssignBusinessAdminDeviceToAgentResponse,
  BusinessAdminDevicesError,
  ReassignBusinessAdminDeviceToAgentInput,
  ReassignBusinessAdminDeviceToAgentResponse,
  UnmapBusinessAdminDeviceInput,
  UnmapBusinessAdminDeviceResponse,
} from '../types/businessAdminDevices';
import {
  BA_DEVICE_ASSIGNMENT_ID_PATTERN,
  BA_DEVICE_ID_PATTERN,
  BA_DEVICE_STAFF_ID_PATTERN,
} from '../types/businessAdminDevices';
import type { BusinessAdminStaffView } from '../types/businessAdminStaff';
import {
  BA_STAFF_ROLE_AGENT,
  BA_STAFF_STATUS_ACTIVE,
} from '../types/businessAdminStaff';
import { listBusinessAdminStaffPage } from './businessAdminStaffService';

async function assertSignedInBusinessAdminSession(
  actionLabel: string
): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: `Firebase is not configured. ${actionLabel} requires a live Business Admin session.`,
    } satisfies BusinessAdminDevicesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: `Sign in as an active Business Admin to ${actionLabel}.`,
      code: 'unauthenticated',
    } satisfies BusinessAdminDevicesError;
  }
}

function assertDeviceId(deviceId: string): string {
  const trimmed = deviceId.trim();
  if (!BA_DEVICE_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies BusinessAdminDevicesError;
  }
  return trimmed;
}

function assertAgentStaffId(staffId: string): string {
  const trimmed = staffId.trim();
  if (!BA_DEVICE_STAFF_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a TB-AGT-###### Agent id.',
    } satisfies BusinessAdminDevicesError;
  }
  return trimmed;
}

function assertExpectedAssignmentId(expectedAssignmentId: string): string {
  const trimmed = expectedAssignmentId.trim();
  if (!BA_DEVICE_ASSIGNMENT_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedAssignmentId must be a TB-DAS-###### id.',
    } satisfies BusinessAdminDevicesError;
  }
  return trimmed;
}

/**
 * Paginate BA Active Agents with client-side Store/Booth placement preview.
 * Backend remains authoritative on assign/reassign.
 */
export async function listEligibleBusinessAdminAgentsForDeviceAssign(): Promise<
  BusinessAdminStaffView[]
> {
  const agents: BusinessAdminStaffView[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessAdminStaffPage({
      role: BA_STAFF_ROLE_AGENT,
      status: BA_STAFF_STATUS_ACTIVE,
      pageSize: 50,
      pageToken,
    });
    for (const row of page.staff) {
      if (isEligibleBaDeviceAssignAgent(row)) agents.push(row);
    }
    pageToken = page.nextPageToken;
  } while (pageToken);
  return agents;
}

/**
 * Business Admin: `assignBusinessAdminDeviceToAgent` (us-central1).
 * Never uses Owner assign callables or organizationService.
 */
export async function assignBusinessAdminDeviceToAgent(
  input: AssignBusinessAdminDeviceToAgentInput
): Promise<AssignBusinessAdminDeviceToAgentResponse> {
  const deviceId = assertDeviceId(input.deviceId);
  const staffId = assertAgentStaffId(input.staffId);
  const payload: Record<string, unknown> = { deviceId, staffId };
  if (input.reason != null && String(input.reason).trim() !== '') {
    payload.reason = String(input.reason).trim();
  }

  try {
    await assertSignedInBusinessAdminSession('assign a device');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'assignBusinessAdminDeviceToAgent'
    );
    const result = await callable(payload);
    return parseAssignBusinessAdminDeviceToAgentResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminDevicesError(err);
  }
}

/**
 * Business Admin: `reassignBusinessAdminDeviceToAgent` (us-central1).
 * expectedAssignmentId must be the current activeDeviceAssignmentId — never guessed.
 */
export async function reassignBusinessAdminDeviceToAgent(
  input: ReassignBusinessAdminDeviceToAgentInput
): Promise<ReassignBusinessAdminDeviceToAgentResponse> {
  const deviceId = assertDeviceId(input.deviceId);
  const expectedAssignmentId = assertExpectedAssignmentId(
    input.expectedAssignmentId
  );
  const staffId = assertAgentStaffId(input.staffId);
  const payload: Record<string, unknown> = {
    deviceId,
    expectedAssignmentId,
    staffId,
  };
  if (input.reason != null && String(input.reason).trim() !== '') {
    payload.reason = String(input.reason).trim();
  }

  try {
    await assertSignedInBusinessAdminSession('reassign a device');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'reassignBusinessAdminDeviceToAgent'
    );
    const result = await callable(payload);
    return parseReassignBusinessAdminDeviceToAgentResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminDevicesError(err);
  }
}

/**
 * Business Admin: `unmapBusinessAdminDevice` (us-central1).
 * expectedAssignmentId must be the current activeDeviceAssignmentId — never guessed.
 */
export async function unmapBusinessAdminDevice(
  input: UnmapBusinessAdminDeviceInput
): Promise<UnmapBusinessAdminDeviceResponse> {
  const deviceId = assertDeviceId(input.deviceId);
  const expectedAssignmentId = assertExpectedAssignmentId(
    input.expectedAssignmentId
  );
  const payload: Record<string, unknown> = {
    deviceId,
    expectedAssignmentId,
  };
  if (input.reason != null && String(input.reason).trim() !== '') {
    payload.reason = String(input.reason).trim();
  }

  try {
    await assertSignedInBusinessAdminSession('unmap a device');
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'unmapBusinessAdminDevice'
    );
    const result = await callable(payload);
    return parseUnmapBusinessAdminDeviceResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminDevicesError(err);
  }
}
