import { httpsCallable } from 'firebase/functions';
import {
  isBusinessDeviceListStatus,
  mapBusinessDevicesError,
  parseAssignBusinessDeviceToAgentResponse,
  parseListBusinessDevicesResponse,
  parseReassignBusinessDeviceToAgentResponse,
  parseUnmapBusinessDeviceResponse,
} from '../auth/businessDevices';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AssignBusinessDeviceToAgentInput,
  AssignBusinessDeviceToAgentResponse,
  BusinessDeviceListItem,
  BusinessDeviceListStatus,
  BusinessDevicesError,
  ListBusinessDevicesResponse,
  ReassignBusinessDeviceToAgentInput,
  ReassignBusinessDeviceToAgentResponse,
  UnmapBusinessDeviceInput,
  UnmapBusinessDeviceResponse,
} from '../types/businessDevices';
import {
  AGENT_STAFF_ID_PATTERN,
  DEFAULT_BUSINESS_DEVICES_PAGE_SIZE,
  DEVICE_ASSIGNMENT_ID_PATTERN,
  DEVICE_ID_PATTERN,
  MAX_BUSINESS_DEVICES_PAGE_SIZE,
} from '../types/businessDevices';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Devices require a live Business Owner session.',
    } satisfies BusinessDevicesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Owner to manage devices.',
      code: 'unauthenticated',
    } satisfies BusinessDevicesError;
  }
}

/** Business Owner: one page of `listBusinessDevices`. */
export async function listBusinessDevicesPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
  status?: BusinessDeviceListStatus | null;
}): Promise<ListBusinessDevicesResponse> {
  try {
    await assertSignedInOwnerSession();
    const pageSize = Math.min(
      Math.max(input?.pageSize ?? DEFAULT_BUSINESS_DEVICES_PAGE_SIZE, 1),
      MAX_BUSINESS_DEVICES_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    if (input?.status) {
      if (!isBusinessDeviceListStatus(input.status)) {
        throw {
          kind: 'invalid_argument',
          message:
            'status must be Available, Assigned, Unmapped, Under Maintenance, or Inactive.',
        } satisfies BusinessDevicesError;
      }
      payload.status = input.status;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessDevices'
    );
    const result = await callable(payload);
    return parseListBusinessDevicesResponse(result.data);
  } catch (err) {
    throw mapBusinessDevicesError(err);
  }
}

/** Follows nextPageToken so filters cover the full Business inventory. */
export async function listAllBusinessDevices(input?: {
  pageSize?: number;
  status?: BusinessDeviceListStatus | null;
}): Promise<BusinessDeviceListItem[]> {
  const devices: BusinessDeviceListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessDevicesPage({
      pageSize: input?.pageSize ?? MAX_BUSINESS_DEVICES_PAGE_SIZE,
      pageToken,
      status: input?.status ?? null,
    });
    devices.push(...page.devices);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return devices;
}

/**
 * Business Owner: `assignBusinessDeviceToAgent`.
 * Store/Booth are derived from the Agent Staff record on the backend.
 */
export async function assignBusinessDeviceToAgent(
  input: AssignBusinessDeviceToAgentInput
): Promise<AssignBusinessDeviceToAgentResponse> {
  const deviceId = input.deviceId.trim();
  const staffId = input.staffId.trim();
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies BusinessDevicesError;
  }
  if (!AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a TB-AGT-###### Agent id.',
    } satisfies BusinessDevicesError;
  }

  const payload: Record<string, unknown> = { deviceId, staffId };
  if (input.reason != null && String(input.reason).trim() !== '') {
    payload.reason = String(input.reason).trim();
  }

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'assignBusinessDeviceToAgent'
    );
    const result = await callable(payload);
    return parseAssignBusinessDeviceToAgentResponse(result.data);
  } catch (err) {
    throw mapBusinessDevicesError(err);
  }
}

/**
 * Business Owner: `unmapBusinessDevice`.
 * Returns the device to Business inventory (Unmapped).
 */
export async function unmapBusinessDevice(
  input: UnmapBusinessDeviceInput
): Promise<UnmapBusinessDeviceResponse> {
  const deviceId = input.deviceId.trim();
  const expectedAssignmentId = input.expectedAssignmentId.trim();
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies BusinessDevicesError;
  }
  if (!DEVICE_ASSIGNMENT_ID_PATTERN.test(expectedAssignmentId)) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedAssignmentId must be a TB-DAS-###### id.',
    } satisfies BusinessDevicesError;
  }

  const payload: Record<string, unknown> = {
    deviceId,
    expectedAssignmentId,
  };
  if (input.reason != null && String(input.reason).trim() !== '') {
    payload.reason = String(input.reason).trim();
  }

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'unmapBusinessDevice'
    );
    const result = await callable(payload);
    return parseUnmapBusinessDeviceResponse(result.data);
  } catch (err) {
    throw mapBusinessDevicesError(err);
  }
}

/**
 * Business Owner: `reassignBusinessDeviceToAgent`.
 * Store/Booth are derived from the target Agent Staff record.
 */
export async function reassignBusinessDeviceToAgent(
  input: ReassignBusinessDeviceToAgentInput
): Promise<ReassignBusinessDeviceToAgentResponse> {
  const deviceId = input.deviceId.trim();
  const expectedAssignmentId = input.expectedAssignmentId.trim();
  const staffId = input.staffId.trim();
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies BusinessDevicesError;
  }
  if (!DEVICE_ASSIGNMENT_ID_PATTERN.test(expectedAssignmentId)) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedAssignmentId must be a TB-DAS-###### id.',
    } satisfies BusinessDevicesError;
  }
  if (!AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a TB-AGT-###### Agent id.',
    } satisfies BusinessDevicesError;
  }

  const payload: Record<string, unknown> = {
    deviceId,
    expectedAssignmentId,
    staffId,
  };
  if (input.reason != null && String(input.reason).trim() !== '') {
    payload.reason = String(input.reason).trim();
  }

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'reassignBusinessDeviceToAgent'
    );
    const result = await callable(payload);
    return parseReassignBusinessDeviceToAgentResponse(result.data);
  } catch (err) {
    throw mapBusinessDevicesError(err);
  }
}
