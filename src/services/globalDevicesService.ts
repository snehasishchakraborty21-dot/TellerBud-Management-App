import { httpsCallable } from 'firebase/functions';
import {
  isApprovedDeviceType,
  isApprovedMaintenanceReason,
  isMaintenanceReturnDateFormat,
  mapGlobalDevicesError,
  parseAllocateGlobalDevicesToBusinessResponse,
  parseDecommissionGlobalDeviceResponse,
  parseListGlobalDeviceMaintenanceRecordsResponse,
  parseListGlobalDevicesResponse,
  parseMarkGlobalDeviceUnderMaintenanceResponse,
  parseRegisterGlobalDeviceResponse,
  parseReturnGlobalDeviceToServiceResponse,
  validateImei,
} from '../auth/globalDevices';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import { listAdminBusinessesPage } from './adminBusinessesService';
import { MAX_ADMIN_BUSINESSES_PAGE_SIZE } from '../types/adminBusinesses';
import type {
  ActiveBusinessOption,
  AdminDeviceListItem,
  AllocateGlobalDevicesToBusinessInput,
  AllocateGlobalDevicesToBusinessResponse,
  DecommissionGlobalDeviceInput,
  DecommissionGlobalDeviceResponse,
  GlobalDevicesError,
  ListGlobalDeviceMaintenanceRecordsInput,
  ListGlobalDeviceMaintenanceRecordsResponse,
  ListGlobalDevicesResponse,
  MarkGlobalDeviceUnderMaintenanceInput,
  MarkGlobalDeviceUnderMaintenanceResponse,
  RegisterGlobalDeviceInput,
  RegisterGlobalDeviceResponse,
  ReturnGlobalDeviceToServiceInput,
  ReturnGlobalDeviceToServiceResponse,
} from '../types/globalDevices';
import {
  BUSINESS_ID_PATTERN,
  DEFAULT_GLOBAL_DEVICES_PAGE_SIZE,
  DEVICE_ID_PATTERN,
  MAX_GLOBAL_DEVICE_MAINTENANCE_HISTORY_PAGES,
  MAX_GLOBAL_DEVICE_MAINTENANCE_PAGE_SIZE,
  DEVICE_MAINTENANCE_ID_PATTERN,
  DEVICE_MAINTENANCE_RETURN_OPTIONS,
  DEVICE_STATUSES_ELIGIBLE_FOR_DECOMMISSION,
  DEVICE_STATUSES_ELIGIBLE_FOR_MAINTENANCE,
  MAX_DECOMMISSION_REASON_LENGTH,
  MAX_DEVICE_ALLOCATION_QUANTITY,
  MAX_DEVICE_MODEL_LENGTH,
  MAX_GLOBAL_DEVICES_PAGE_SIZE,
  MAX_HEADWIND_MDM_DEVICE_ID_LENGTH,
  MAX_MAINTENANCE_NOTES_LENGTH,
  MAX_MAINTENANCE_RESOLUTION_NOTES_LENGTH,
  MIN_OTHER_MAINTENANCE_NOTES_LENGTH,
} from '../types/globalDevices';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Devices require a live Super Admin session.',
    } satisfies GlobalDevicesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to manage devices.',
      code: 'unauthenticated',
    } satisfies GlobalDevicesError;
  }
}

function currentSuperAdminUid(): string | null {
  return getFirebaseAuth().currentUser?.uid ?? null;
}

function assertSameDeviceHistorySession(uid: string): void {
  if (currentSuperAdminUid() !== uid) {
    throw {
      kind: 'unauthenticated',
      code: 'session-changed',
      message:
        'The Super Admin session changed before this maintenance history could be used.',
    } satisfies GlobalDevicesError;
  }
}

function requireHistoryDeviceId(deviceId: string): string {
  const normalized = deviceId.trim();
  if (!DEVICE_ID_PATTERN.test(normalized)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies GlobalDevicesError;
  }
  return normalized;
}

/**
 * Super Admin: one page of `listGlobalDeviceMaintenanceRecords`.
 * The returned nextPageToken is opaque and is sent back unchanged.
 */
export async function listGlobalDeviceMaintenanceRecordsPage(
  input: ListGlobalDeviceMaintenanceRecordsInput
): Promise<ListGlobalDeviceMaintenanceRecordsResponse> {
  const deviceId = requireHistoryDeviceId(input.deviceId);
  const payload: Record<string, unknown> = { deviceId };
  if (input.pageSize !== undefined) {
    if (
      !Number.isSafeInteger(input.pageSize) ||
      input.pageSize < 1 ||
      input.pageSize > MAX_GLOBAL_DEVICE_MAINTENANCE_PAGE_SIZE
    ) {
      throw {
        kind: 'invalid_argument',
        message: `pageSize must be 1-${MAX_GLOBAL_DEVICE_MAINTENANCE_PAGE_SIZE}.`,
      } satisfies GlobalDevicesError;
    }
    payload.pageSize = input.pageSize;
  }
  if (input.pageToken !== undefined && input.pageToken !== null) {
    if (typeof input.pageToken !== 'string' || input.pageToken === '') {
      throw {
        kind: 'invalid_argument',
        message: 'pageToken is invalid.',
      } satisfies GlobalDevicesError;
    }
    payload.pageToken = input.pageToken;
  }

  try {
    await assertSignedInSuperAdminSession();
    const sessionUid = currentSuperAdminUid();
    if (!sessionUid) {
      throw {
        kind: 'unauthenticated',
        message:
          'Sign in as a verified Firebase Super Admin to manage devices.',
        code: 'unauthenticated',
      } satisfies GlobalDevicesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listGlobalDeviceMaintenanceRecords'
    );
    const result = await callable(payload);
    assertSameDeviceHistorySession(sessionUid);
    return parseListGlobalDeviceMaintenanceRecordsResponse(
      result.data,
      deviceId
    );
  } catch (err) {
    const sessionUid = currentSuperAdminUid();
    if (
      err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as GlobalDevicesError).code === 'session-changed'
    ) {
      throw err;
    }
    if (!sessionUid) {
      throw {
        kind: 'unauthenticated',
        code: 'session-changed',
        message:
          'The Super Admin session changed before this maintenance history could be used.',
      } satisfies GlobalDevicesError;
    }
    throw mapGlobalDevicesError(err);
  }
}

/**
 * Follows opaque nextPageToken values for one device.
 * A session change or a later-page failure returns no records.
 */
export async function listAllGlobalDeviceMaintenanceRecords(
  deviceId: string,
  pageSize?: number
): Promise<ListGlobalDeviceMaintenanceRecordsResponse['records']> {
  await assertSignedInSuperAdminSession();
  const sessionUid = currentSuperAdminUid();
  if (!sessionUid) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to manage devices.',
      code: 'unauthenticated',
    } satisfies GlobalDevicesError;
  }

  const records: ListGlobalDeviceMaintenanceRecordsResponse['records'] = [];
  let pageToken: string | null = null;
  const seenTokens = new Set<string>();
  for (let page = 0; page < MAX_GLOBAL_DEVICE_MAINTENANCE_HISTORY_PAGES; page += 1) {
    assertSameDeviceHistorySession(sessionUid);
    const response = await listGlobalDeviceMaintenanceRecordsPage({
      deviceId,
      ...(pageSize !== undefined ? { pageSize } : {}),
      ...(pageToken ? { pageToken } : {}),
    });
    assertSameDeviceHistorySession(sessionUid);
    records.push(...response.records);
    if (!response.nextPageToken) {
      return records;
    }
    if (seenTokens.has(response.nextPageToken)) {
      throw {
        kind: 'service_unavailable',
        message:
          'Maintenance history pagination repeated a page token. Refresh before using a partial history.',
      } satisfies GlobalDevicesError;
    }
    seenTokens.add(response.nextPageToken);
    pageToken = response.nextPageToken;
  }
  throw {
    kind: 'service_unavailable',
    message:
      'Maintenance history was incomplete. Refresh before using a partial history.',
  } satisfies GlobalDevicesError;
}

/** Super Admin: one page of `listGlobalDevices`. */
export async function listGlobalDevicesPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListGlobalDevicesResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const pageSize = Math.min(
      Math.max(input?.pageSize ?? DEFAULT_GLOBAL_DEVICES_PAGE_SIZE, 1),
      MAX_GLOBAL_DEVICES_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listGlobalDevices'
    );
    const result = await callable(payload);
    return parseListGlobalDevicesResponse(result.data);
  } catch (err) {
    throw mapGlobalDevicesError(err);
  }
}

/** Follows nextPageToken so search/filters cover the full registry. */
export async function listAllGlobalDevices(input?: {
  pageSize?: number;
}): Promise<AdminDeviceListItem[]> {
  const devices: AdminDeviceListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listGlobalDevicesPage({
      pageSize: input?.pageSize ?? MAX_GLOBAL_DEVICES_PAGE_SIZE,
      pageToken,
    });
    devices.push(...page.devices);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return devices;
}

/** Super Admin: `registerGlobalDevice`. */
export async function registerGlobalDevice(
  input: RegisterGlobalDeviceInput
): Promise<RegisterGlobalDeviceResponse> {
  const deviceModel = input.deviceModel.trim();
  const deviceType = String(input.deviceType).trim();
  const imei1 = input.imei1.trim();
  if (!deviceModel || deviceModel.length > MAX_DEVICE_MODEL_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceModel is required.',
    } satisfies GlobalDevicesError;
  }
  if (!isApprovedDeviceType(deviceType)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceType must be an approved Device Type.',
    } satisfies GlobalDevicesError;
  }
  const imei1Error = validateImei(imei1, 'IMEI 1');
  if (imei1Error) {
    throw {
      kind: 'invalid_argument',
      message: imei1Error,
    } satisfies GlobalDevicesError;
  }

  let imei2: string | null = null;
  if (input.imei2 != null && String(input.imei2).trim() !== '') {
    imei2 = String(input.imei2).trim();
    const imei2Error = validateImei(imei2, 'IMEI 2');
    if (imei2Error) {
      throw {
        kind: 'invalid_argument',
        message: imei2Error,
      } satisfies GlobalDevicesError;
    }
    if (imei2 === imei1) {
      throw {
        kind: 'invalid_argument',
        message: 'imei2 must differ from imei1.',
      } satisfies GlobalDevicesError;
    }
  }

  let headwindMdmDeviceId: string | null = null;
  if (
    input.headwindMdmDeviceId != null &&
    String(input.headwindMdmDeviceId).trim() !== ''
  ) {
    headwindMdmDeviceId = String(input.headwindMdmDeviceId).trim();
    if (headwindMdmDeviceId.length > MAX_HEADWIND_MDM_DEVICE_ID_LENGTH) {
      throw {
        kind: 'invalid_argument',
        message: 'Headwind MDM Device ID is too long.',
      } satisfies GlobalDevicesError;
    }
  }

  try {
    await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      deviceModel,
      deviceType,
      imei1,
    };
    if (imei2) payload.imei2 = imei2;
    if (headwindMdmDeviceId) payload.headwindMdmDeviceId = headwindMdmDeviceId;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'registerGlobalDevice'
    );
    const result = await callable(payload);
    return parseRegisterGlobalDeviceResponse(result.data);
  } catch (err) {
    throw mapGlobalDevicesError(err);
  }
}

/**
 * Super Admin: `allocateGlobalDevicesToBusiness`.
 * Reuse the same idempotencyKey + payload when the prior result was uncertain.
 */
export async function allocateGlobalDevicesToBusiness(
  input: AllocateGlobalDevicesToBusinessInput
): Promise<AllocateGlobalDevicesToBusinessResponse> {
  const businessId = input.businessId.trim();
  const idempotencyKey = input.idempotencyKey.trim();
  if (!BUSINESS_ID_PATTERN.test(businessId)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a TB-BIZ-###### id.',
    } satisfies GlobalDevicesError;
  }
  if (
    !Number.isSafeInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > MAX_DEVICE_ALLOCATION_QUANTITY
  ) {
    throw {
      kind: 'invalid_argument',
      message: `quantity must be an integer from 1 to ${MAX_DEVICE_ALLOCATION_QUANTITY}.`,
    } satisfies GlobalDevicesError;
  }
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    throw {
      kind: 'invalid_argument',
      message: 'idempotencyKey must be 8-128 URL-safe characters.',
    } satisfies GlobalDevicesError;
  }
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'allocateGlobalDevicesToBusiness'
    );
    const result = await callable({
      businessId,
      quantity: input.quantity,
      idempotencyKey,
    });
    return parseAllocateGlobalDevicesToBusinessResponse(result.data);
  } catch (err) {
    throw mapGlobalDevicesError(err);
  }
}

/** Bound on following Active Business Directory pages for the allocation picker. */
export const MAX_DEVICE_ALLOCATION_BUSINESS_PAGES = 200;

function assertSameAllocationBusinessSession(uid: string): void {
  if (currentSuperAdminUid() !== uid) {
    throw {
      kind: 'unauthenticated',
      code: 'session-changed',
      message:
        'The Super Admin session changed before Active Businesses could be used.',
    } satisfies GlobalDevicesError;
  }
}

/**
 * Active Businesses for the allocation picker.
 * Pages listAdminBusinesses filtered to Active and keeps canonical businessId
 * and name. Businesses omitted by the directory order are not added here.
 */
export async function listActiveBusinessesForDeviceAllocation(): Promise<
  ActiveBusinessOption[]
> {
  await assertSignedInSuperAdminSession();
  const sessionUid = currentSuperAdminUid();
  if (!sessionUid) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to manage devices.',
      code: 'unauthenticated',
    } satisfies GlobalDevicesError;
  }

  const options: ActiveBusinessOption[] = [];
  const seen = new Set<string>();
  const seenTokens = new Set<string>();
  let pageToken: string | null = null;

  for (let pageIndex = 0; pageIndex < MAX_DEVICE_ALLOCATION_BUSINESS_PAGES; pageIndex += 1) {
    assertSameAllocationBusinessSession(sessionUid);
    let page;
    try {
      page = await listAdminBusinessesPage({
        pageSize: MAX_ADMIN_BUSINESSES_PAGE_SIZE,
        pageToken,
        status: 'Active',
      });
    } catch (err) {
      assertSameAllocationBusinessSession(sessionUid);
      throw err;
    }
    assertSameAllocationBusinessSession(sessionUid);

    for (const business of page.businesses) {
      if (business.status !== 'Active') continue;
      const businessId = (business.businessId || '').trim();
      const businessName = (business.name || '').trim();
      if (
        !BUSINESS_ID_PATTERN.test(businessId) ||
        !businessName ||
        seen.has(businessId)
      ) {
        continue;
      }
      seen.add(businessId);
      options.push({ businessId, businessName });
    }

    const nextPageToken = page.nextPageToken;
    if (!nextPageToken) {
      return options.sort((a, b) =>
        a.businessName.localeCompare(b.businessName, undefined, {
          sensitivity: 'base',
        })
      );
    }
    if (seenTokens.has(nextPageToken)) {
      throw {
        kind: 'service_unavailable',
        message:
          'Active Business pagination repeated a page token. Refresh before using a partial list.',
      } satisfies GlobalDevicesError;
    }
    seenTokens.add(nextPageToken);
    pageToken = nextPageToken;
  }

  throw {
    kind: 'service_unavailable',
    message:
      'Active Businesses were incomplete. Refresh before using a partial list.',
  } satisfies GlobalDevicesError;
}

export function createDeviceAllocationIdempotencyKey(): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2)}`;
  return `alloc_${rand}`.slice(0, 128);
}

/** Super Admin: `markGlobalDeviceUnderMaintenance`. */
export async function markGlobalDeviceUnderMaintenance(
  input: MarkGlobalDeviceUnderMaintenanceInput
): Promise<MarkGlobalDeviceUnderMaintenanceResponse> {
  const deviceId = input.deviceId.trim();
  const reason = String(input.reason).trim();
  const expectedStatus = String(input.expectedStatus).trim();
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies GlobalDevicesError;
  }
  if (!isApprovedMaintenanceReason(reason)) {
    throw {
      kind: 'invalid_argument',
      message: 'reason must be one of the approved maintenance reasons.',
    } satisfies GlobalDevicesError;
  }
  if (
    !(DEVICE_STATUSES_ELIGIBLE_FOR_MAINTENANCE as readonly string[]).includes(
      expectedStatus
    )
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'expectedStatus must be Available, Assigned, Unmapped, or Inactive.',
    } satisfies GlobalDevicesError;
  }

  let notes: string | null = null;
  if (input.notes != null && String(input.notes).trim() !== '') {
    notes = String(input.notes).trim().replace(/\s+/g, ' ');
    if (notes.length > MAX_MAINTENANCE_NOTES_LENGTH) {
      throw {
        kind: 'invalid_argument',
        message: 'notes is too long.',
      } satisfies GlobalDevicesError;
    }
  }
  if (
    reason === 'Other' &&
    (notes === null || notes.length < MIN_OTHER_MAINTENANCE_NOTES_LENGTH)
  ) {
    throw {
      kind: 'invalid_argument',
      message: `notes are required (at least ${MIN_OTHER_MAINTENANCE_NOTES_LENGTH} characters) when reason is "Other".`,
    } satisfies GlobalDevicesError;
  }

  let expectedReturnDate: string | null = null;
  if (
    input.expectedReturnDate != null &&
    String(input.expectedReturnDate).trim() !== ''
  ) {
    expectedReturnDate = String(input.expectedReturnDate).trim();
    if (!isMaintenanceReturnDateFormat(expectedReturnDate)) {
      throw {
        kind: 'invalid_argument',
        message: 'expectedReturnDate must be YYYY-MM-DD.',
      } satisfies GlobalDevicesError;
    }
  }

  const payload: Record<string, unknown> = {
    deviceId,
    reason,
    expectedStatus,
  };
  if (notes) payload.notes = notes;
  if (expectedReturnDate) payload.expectedReturnDate = expectedReturnDate;

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'markGlobalDeviceUnderMaintenance'
    );
    const result = await callable(payload);
    return parseMarkGlobalDeviceUnderMaintenanceResponse(result.data);
  } catch (err) {
    throw mapGlobalDevicesError(err);
  }
}

/** Super Admin: `returnGlobalDeviceToService`. */
export async function returnGlobalDeviceToService(
  input: ReturnGlobalDeviceToServiceInput
): Promise<ReturnGlobalDeviceToServiceResponse> {
  const deviceId = input.deviceId.trim();
  const expectedMaintenanceRecordId =
    input.expectedMaintenanceRecordId.trim();
  const resolutionNotes = input.resolutionNotes.trim().replace(/\s+/g, ' ');
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies GlobalDevicesError;
  }
  if (!DEVICE_MAINTENANCE_ID_PATTERN.test(expectedMaintenanceRecordId)) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedMaintenanceRecordId must be a TB-MNT-###### id.',
    } satisfies GlobalDevicesError;
  }
  if (!resolutionNotes) {
    throw {
      kind: 'invalid_argument',
      message: 'resolutionNotes is required.',
    } satisfies GlobalDevicesError;
  }
  if (resolutionNotes.length > MAX_MAINTENANCE_RESOLUTION_NOTES_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'resolutionNotes is too long.',
    } satisfies GlobalDevicesError;
  }
  if (
    input.returnOption !==
      DEVICE_MAINTENANCE_RETURN_OPTIONS.AVAILABLE_DEPOT &&
    input.returnOption !==
      DEVICE_MAINTENANCE_RETURN_OPTIONS.RESTORE_PREVIOUS
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'returnOption must be AVAILABLE_DEPOT or RESTORE_PREVIOUS.',
    } satisfies GlobalDevicesError;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'returnGlobalDeviceToService'
    );
    const result = await callable({
      deviceId,
      resolutionNotes,
      returnOption: input.returnOption,
      expectedMaintenanceRecordId,
    });
    return parseReturnGlobalDeviceToServiceResponse(result.data);
  } catch (err) {
    throw mapGlobalDevicesError(err);
  }
}

/** Super Admin: `decommissionGlobalDevice`. */
export async function decommissionGlobalDevice(
  input: DecommissionGlobalDeviceInput
): Promise<DecommissionGlobalDeviceResponse> {
  const deviceId = input.deviceId.trim();
  const reason = input.reason.trim().replace(/\s+/g, ' ');
  const expectedStatus = String(input.expectedStatus).trim();
  if (!DEVICE_ID_PATTERN.test(deviceId)) {
    throw {
      kind: 'invalid_argument',
      message: 'deviceId must be a TB-DEV-###### id.',
    } satisfies GlobalDevicesError;
  }
  if (!reason) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is required.',
    } satisfies GlobalDevicesError;
  }
  if (reason.length > MAX_DECOMMISSION_REASON_LENGTH) {
    throw {
      kind: 'invalid_argument',
      message: 'reason is too long.',
    } satisfies GlobalDevicesError;
  }
  if (
    !(DEVICE_STATUSES_ELIGIBLE_FOR_DECOMMISSION as readonly string[]).includes(
      expectedStatus
    )
  ) {
    throw {
      kind: 'invalid_argument',
      message:
        'expectedStatus must be Available, Assigned, Unmapped, Inactive, or Under Maintenance.',
    } satisfies GlobalDevicesError;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'decommissionGlobalDevice'
    );
    const result = await callable({
      deviceId,
      reason,
      expectedStatus,
    });
    return parseDecommissionGlobalDeviceResponse(result.data);
  } catch (err) {
    throw mapGlobalDevicesError(err);
  }
}
