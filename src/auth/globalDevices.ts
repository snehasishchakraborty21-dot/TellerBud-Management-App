import type {
  AdminDeviceListItem,
  AdminDeviceMaintenanceRecord,
  AllocateGlobalDevicesToBusinessResponse,
  DecommissionGlobalDeviceResponse,
  DevicePreviousAllocationSnapshot,
  GlobalDevicesError,
  GlobalDevicesErrorKind,
  ListGlobalDeviceMaintenanceRecordsResponse,
  ListGlobalDevicesResponse,
  MarkGlobalDeviceUnderMaintenanceResponse,
  RegisterGlobalDeviceResponse,
  ReturnGlobalDeviceToServiceResponse,
} from '../types/globalDevices';
import {
  DEVICE_ID_PATTERN,
  DEVICE_MAINTENANCE_ID_PATTERN,
  GLOBAL_DEVICE_TYPES,
  GLOBAL_MAINTENANCE_REASONS,
  IMEI_PATTERN,
} from '../types/globalDevices';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

export function globalDevicesErrorMessage(
  kind: GlobalDevicesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to manage devices.';
    case 'permission':
      return 'This account is not authorised to manage the Global Device Repository.';
    case 'not_found':
      return 'Business or device was not found.';
    case 'already_exists':
      return 'A device with this identifier is already registered.';
    case 'failed_precondition':
      return 'Not enough Available devices in the Global Device Repository.';
    case 'invalid_argument':
      return 'Invalid device request.';
    case 'aborted':
      return 'Device status or maintenance record changed. Refresh and try again.';
    case 'service_unavailable':
      return 'Device registry is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update devices right now.';
  }
}

export function isApprovedMaintenanceReason(value: string): boolean {
  return (GLOBAL_MAINTENANCE_REASONS as readonly string[]).includes(value);
}

/** YYYY-MM-DD calendar date (backend-approved date format). */
export function isMaintenanceReturnDateFormat(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map((part) => Number(part));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function parsePreviousAllocationSnapshot(
  value: unknown
): DevicePreviousAllocationSnapshot | null {
  const root = asRecord(value);
  if (!root) return null;
  return {
    businessId: readNullableString(root.businessId),
    storeId: readNullableString(root.storeId),
    storeName: readNullableString(root.storeName),
    boothId: readNullableString(root.boothId),
    boothName: readNullableString(root.boothName),
    staffId:
      readNullableString(root.staffId) ||
      readNullableString(root.staffUserId),
    staffName: readNullableString(root.staffName),
    activeDeviceAssignmentId: readNullableString(
      root.activeDeviceAssignmentId
    ),
    previousStatus: asTrimmedString(root.previousStatus) || 'Available',
  };
}

/** Global depot: Available and not allocated to any Business. */
export function isDeviceAvailableInGlobalDepot(device: {
  status: string;
  allocatedBusinessId?: string | null;
}): boolean {
  if (device.status !== 'Available') return false;
  const allocated = (device.allocatedBusinessId || '').trim();
  return allocated === '';
}

export function parseAdminDeviceListItem(value: unknown): AdminDeviceListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Device payload was malformed.',
    } satisfies GlobalDevicesError;
  }
  const deviceId = asTrimmedString(root.deviceId);
  const deviceModel =
    asTrimmedString(root.deviceModel) || asTrimmedString(root.deviceName);
  const imei1 = asTrimmedString(root.imei1);
  if (!deviceId || !DEVICE_ID_PATTERN.test(deviceId) || !deviceModel || !imei1) {
    throw {
      kind: 'service_unavailable',
      message: 'Device response was missing required identity fields.',
    } satisfies GlobalDevicesError;
  }
  return {
    deviceId,
    deviceModel,
    deviceName: asTrimmedString(root.deviceName) || deviceModel,
    deviceType: asTrimmedString(root.deviceType) || 'POS Terminal',
    imei1,
    imei2: readNullableString(root.imei2),
    headwindMdmDeviceId: readNullableString(root.headwindMdmDeviceId),
    status: asTrimmedString(root.status) || 'Available',
    allocatedBusinessId: readNullableString(root.allocatedBusinessId),
    registeredAt: readNullableString(root.registeredAt),
    registeredByAdminId: readNullableString(root.registeredByAdminId),
    updatedAt: readNullableString(root.updatedAt),
    currentMaintenanceRecordId: readNullableString(
      root.currentMaintenanceRecordId
    ),
    maintenanceReason: readNullableString(root.maintenanceReason),
    maintenanceNotes: readNullableString(root.maintenanceNotes),
    maintenanceStartDate: readNullableString(root.maintenanceStartDate),
    expectedReturnDate: readNullableString(root.expectedReturnDate),
    previousAllocationBeforeMaintenance: parsePreviousAllocationSnapshot(
      root.previousAllocationBeforeMaintenance
    ),
    decommissionReason: readNullableString(root.decommissionReason),
    decommissionedAt: readNullableString(root.decommissionedAt),
    decommissionedByAdminId: readNullableString(root.decommissionedByAdminId),
  };
}

function malformedHistory(message: string): never {
  throw {
    kind: 'service_unavailable',
    message,
  } satisfies GlobalDevicesError;
}

function readHistoryNullableString(
  value: unknown,
  field: string
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    malformedHistory(`Maintenance history ${field} was malformed.`);
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function parseHistoryAllocation(
  value: unknown,
  field: string
): DevicePreviousAllocationSnapshot | null {
  if (value === null || value === undefined) return null;
  const root = asRecord(value);
  if (!root) {
    malformedHistory(`Maintenance history ${field} was malformed.`);
  }
  const previousStatus = readHistoryNullableString(
    root.previousStatus,
    `${field}.previousStatus`
  );
  return {
    businessId: readHistoryNullableString(
      root.businessId,
      `${field}.businessId`
    ),
    storeId: readHistoryNullableString(root.storeId, `${field}.storeId`),
    storeName: readHistoryNullableString(root.storeName, `${field}.storeName`),
    boothId: readHistoryNullableString(root.boothId, `${field}.boothId`),
    boothName: readHistoryNullableString(root.boothName, `${field}.boothName`),
    staffId:
      readHistoryNullableString(root.staffId, `${field}.staffId`) ||
      readHistoryNullableString(root.staffUserId, `${field}.staffUserId`),
    staffName: readHistoryNullableString(root.staffName, `${field}.staffName`),
    activeDeviceAssignmentId: readHistoryNullableString(
      root.activeDeviceAssignmentId,
      `${field}.activeDeviceAssignmentId`
    ),
    previousStatus: previousStatus || '',
  };
}

export function parseAdminDeviceMaintenanceRecord(
  value: unknown,
  expectedDeviceId?: string
): AdminDeviceMaintenanceRecord {
  const root = asRecord(value);
  if (!root) {
    malformedHistory('Maintenance history record was malformed.');
  }
  const maintenanceRecordId = asTrimmedString(root.maintenanceRecordId);
  const deviceId = asTrimmedString(root.deviceId);
  const reason = asTrimmedString(root.reason);
  if (
    !DEVICE_MAINTENANCE_ID_PATTERN.test(maintenanceRecordId) ||
    !DEVICE_ID_PATTERN.test(deviceId) ||
    !reason
  ) {
    malformedHistory(
      'Maintenance history record was missing a valid id, device, or reason.'
    );
  }
  if (expectedDeviceId && deviceId !== expectedDeviceId) {
    malformedHistory(
      'Maintenance history record did not belong to the requested device.'
    );
  }
  return {
    maintenanceRecordId,
    deviceId,
    deviceName: readHistoryNullableString(root.deviceName, 'deviceName'),
    previousStatus: readHistoryNullableString(
      root.previousStatus,
      'previousStatus'
    ),
    maintenanceStatus: readHistoryNullableString(
      root.maintenanceStatus,
      'maintenanceStatus'
    ),
    reason,
    notes: readHistoryNullableString(root.notes, 'notes'),
    startDate: readHistoryNullableString(root.startDate, 'startDate'),
    expectedReturnDate: readHistoryNullableString(
      root.expectedReturnDate,
      'expectedReturnDate'
    ),
    completionDate: readHistoryNullableString(
      root.completionDate,
      'completionDate'
    ),
    resolutionNotes: readHistoryNullableString(
      root.resolutionNotes,
      'resolutionNotes'
    ),
    resultingStatus: readHistoryNullableString(
      root.resultingStatus,
      'resultingStatus'
    ),
    returnOption: readHistoryNullableString(root.returnOption, 'returnOption'),
    previousAllocation: parseHistoryAllocation(
      root.previousAllocation,
      'previousAllocation'
    ),
    resultingAllocation: parseHistoryAllocation(
      root.resultingAllocation,
      'resultingAllocation'
    ),
    createdAt: readHistoryNullableString(root.createdAt, 'createdAt'),
    updatedAt: readHistoryNullableString(root.updatedAt, 'updatedAt'),
  };
}

export function parseListGlobalDeviceMaintenanceRecordsResponse(
  data: unknown,
  expectedDeviceId?: string
): ListGlobalDeviceMaintenanceRecordsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.records)) {
    malformedHistory('Empty or invalid maintenance history response.');
  }
  let nextPageToken: string | null = null;
  if (root.nextPageToken !== null && root.nextPageToken !== undefined) {
    if (typeof root.nextPageToken !== 'string' || root.nextPageToken === '') {
      malformedHistory('Maintenance history nextPageToken was malformed.');
    }
    nextPageToken = root.nextPageToken;
  }
  return {
    records: root.records.map((item) =>
      parseAdminDeviceMaintenanceRecord(item, expectedDeviceId)
    ),
    nextPageToken,
  };
}

export function parseListGlobalDevicesResponse(
  data: unknown
): ListGlobalDevicesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.devices)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid global devices list response.',
    } satisfies GlobalDevicesError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    devices: root.devices.map((item) => parseAdminDeviceListItem(item)),
    nextPageToken,
  };
}

export function parseRegisterGlobalDeviceResponse(
  data: unknown
): RegisterGlobalDeviceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty register device response.',
    } satisfies GlobalDevicesError;
  }
  return {
    device: parseAdminDeviceListItem(root.device),
    created: root.created === true,
  };
}

export function parseAllocateGlobalDevicesToBusinessResponse(
  data: unknown
): AllocateGlobalDevicesToBusinessResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty allocate devices response.',
    } satisfies GlobalDevicesError;
  }
  const allocationId = asTrimmedString(root.allocationId);
  const businessId = asTrimmedString(root.businessId);
  const deviceIds = Array.isArray(root.deviceIds)
    ? root.deviceIds
        .filter((id): id is string => typeof id === 'string')
        .map((id) => id.trim())
        .filter(Boolean)
    : [];
  if (!allocationId || !businessId) {
    throw {
      kind: 'service_unavailable',
      message: 'Allocation response was incomplete.',
    } satisfies GlobalDevicesError;
  }
  const quantity =
    typeof root.quantity === 'number' && Number.isSafeInteger(root.quantity)
      ? root.quantity
      : deviceIds.length;
  return {
    allocationId,
    businessId,
    quantity,
    deviceIds,
    allocatedAt: asTrimmedString(root.allocatedAt) || new Date().toISOString(),
    created: root.created === true,
  };
}

export function parseMarkGlobalDeviceUnderMaintenanceResponse(
  data: unknown
): MarkGlobalDeviceUnderMaintenanceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty mark-under-maintenance response.',
    } satisfies GlobalDevicesError;
  }
  const maintenanceRecordId = asTrimmedString(root.maintenanceRecordId);
  if (!DEVICE_MAINTENANCE_ID_PATTERN.test(maintenanceRecordId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Maintenance response was missing a valid maintenanceRecordId.',
    } satisfies GlobalDevicesError;
  }
  return {
    device: parseAdminDeviceListItem(root.device),
    maintenanceRecordId,
    created: root.created === true,
  };
}

export function parseReturnGlobalDeviceToServiceResponse(
  data: unknown
): ReturnGlobalDeviceToServiceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty return-to-service response.',
    } satisfies GlobalDevicesError;
  }
  const device = parseAdminDeviceListItem(root.device);
  const maintenanceRecordId = asTrimmedString(root.maintenanceRecordId);
  if (!DEVICE_MAINTENANCE_ID_PATTERN.test(maintenanceRecordId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Return response was missing a valid maintenanceRecordId.',
    } satisfies GlobalDevicesError;
  }
  return {
    device,
    maintenanceRecordId,
    resultingStatus: asTrimmedString(root.resultingStatus) || device.status,
    created: root.created === true,
  };
}

export function parseDecommissionGlobalDeviceResponse(
  data: unknown
): DecommissionGlobalDeviceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty decommission device response.',
    } satisfies GlobalDevicesError;
  }
  return {
    device: parseAdminDeviceListItem(root.device),
    created: root.created === true,
  };
}

export function mapGlobalDevicesError(err: unknown): GlobalDevicesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as GlobalDevicesError).message === 'string'
  ) {
    return err as GlobalDevicesError;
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

  const detailsRaw =
    err && typeof err === 'object' && 'details' in err
      ? (err as { details?: unknown }).details
      : undefined;
  const detailsRec = asRecord(detailsRaw);
  const details = detailsRec
    ? {
        reason: asTrimmedString(detailsRec.reason) || undefined,
        required:
          typeof detailsRec.required === 'number'
            ? detailsRec.required
            : undefined,
        available:
          typeof detailsRec.available === 'number'
            ? detailsRec.available
            : undefined,
        deviceId: asTrimmedString(detailsRec.deviceId) || undefined,
        expectedStatus:
          asTrimmedString(detailsRec.expectedStatus) || undefined,
        currentStatus: asTrimmedString(detailsRec.currentStatus) || undefined,
        expectedMaintenanceRecordId:
          asTrimmedString(detailsRec.expectedMaintenanceRecordId) || undefined,
        currentMaintenanceRecordId:
          asTrimmedString(detailsRec.currentMaintenanceRecordId) || undefined,
        status: asTrimmedString(detailsRec.status) || undefined,
      }
    : undefined;

  const kindMap: Record<string, GlobalDevicesErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'already-exists': 'already_exists',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    aborted: 'aborted',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      globalDevicesErrorMessage(kind === 'unknown' ? 'unknown' : kind),
    details,
  };
}

/** Errors where the write outcome may be uncertain — retry same idempotency key. */
export function isUncertainDeviceAllocationError(
  err: GlobalDevicesError
): boolean {
  return (
    err.kind === 'service_unavailable' ||
    err.code === 'unavailable' ||
    err.code === 'deadline-exceeded' ||
    err.code === 'internal'
  );
}

export function isStaleDeviceStatusError(err: GlobalDevicesError): boolean {
  return (
    err.kind === 'aborted' &&
    (err.details?.reason === 'stale_device_status' ||
      err.message.toLowerCase().includes('status changed'))
  );
}

export function isStaleMaintenanceRecordError(
  err: GlobalDevicesError
): boolean {
  return (
    err.kind === 'aborted' &&
    (err.details?.reason === 'stale_maintenance_record' ||
      err.message.toLowerCase().includes('maintenance record changed'))
  );
}

export function validateImei(value: string, label: string): string | null {
  if (!IMEI_PATTERN.test(value)) {
    return `${label} must be exactly 15 digits.`;
  }
  return null;
}

export function isApprovedDeviceType(value: string): boolean {
  return (GLOBAL_DEVICE_TYPES as readonly string[]).includes(value);
}
