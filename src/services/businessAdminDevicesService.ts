import { httpsCallable } from 'firebase/functions';
import {
  isBusinessAdminDeviceListStatus,
  mapBusinessAdminDevicesError,
  parseGetBusinessAdminDeviceResponse,
  parseListBusinessAdminDevicesResponse,
} from '../auth/businessAdminDevices';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminDeviceStatus,
  BusinessAdminDevicesError,
  GetBusinessAdminDeviceResponse,
  ListBusinessAdminDevicesInput,
  ListBusinessAdminDevicesResponse,
} from '../types/businessAdminDevices';
import {
  BA_DEVICE_ID_PATTERN,
  DEFAULT_BA_DEVICES_PAGE_SIZE,
  MAX_BA_DEVICES_PAGE_SIZE,
} from '../types/businessAdminDevices';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Device Management requires a live Business Admin session.',
    } satisfies BusinessAdminDevicesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view Device Management.',
      code: 'unauthenticated',
    } satisfies BusinessAdminDevicesError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_DEVICES_PAGE_SIZE, 1),
    MAX_BA_DEVICES_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: BusinessAdminDeviceStatus | null | undefined
): BusinessAdminDeviceStatus | null {
  if (status === null || status === undefined) return null;
  if (!isBusinessAdminDeviceListStatus(status)) {
    throw {
      kind: 'invalid_argument',
      message:
        'status must be Available, Assigned, Unmapped, Under Maintenance, or Inactive.',
    } satisfies BusinessAdminDevicesError;
  }
  return status;
}

/**
 * Business Admin: one page of `listBusinessAdminDevices`.
 * Never sends businessId. Never uses Owner/SA device callables.
 */
export async function listBusinessAdminDevicesPage(
  input?: ListBusinessAdminDevicesInput
): Promise<ListBusinessAdminDevicesResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminDevices'
    );
    const result = await callable(payload);
    return parseListBusinessAdminDevicesResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminDevicesError(err);
  }
}

/** Business Admin: `getBusinessAdminDevice` by deviceId only. */
export async function getBusinessAdminDevice(
  deviceId: string
): Promise<GetBusinessAdminDeviceResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = deviceId.trim();
    if (!BA_DEVICE_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'deviceId format is invalid.',
      } satisfies BusinessAdminDevicesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminDevice'
    );
    const result = await callable({ deviceId: id });
    return parseGetBusinessAdminDeviceResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminDevicesError(err);
  }
}
