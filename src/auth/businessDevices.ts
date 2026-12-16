import type {
  AssignBusinessDeviceToAgentResponse,
  BusinessDeviceAssignmentSummary,
  BusinessDeviceListItem,
  BusinessDevicesError,
  BusinessDevicesErrorKind,
  ListBusinessDevicesResponse,
  ReassignBusinessDeviceToAgentResponse,
  UnmapBusinessDeviceResponse,
} from '../types/businessDevices';
import {
  BUSINESS_DEVICE_LIST_STATUSES,
  DEVICE_ASSIGNMENT_ID_PATTERN,
  DEVICE_ID_PATTERN,
} from '../types/businessDevices';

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

export function businessDevicesErrorMessage(
  kind: BusinessDevicesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to manage devices.';
    case 'permission':
      return 'This account is not authorised to manage Business devices.';
    case 'not_found':
      return 'Device not found or not allocated to your Business.';
    case 'already_exists':
      return 'This device is already assigned to another Agent.';
    case 'failed_precondition':
      return 'Device cannot be assigned with the current inventory or Agent state.';
    case 'invalid_argument':
      return 'Invalid device request.';
    case 'aborted':
      return 'Device assignment changed. Please retry.';
    case 'service_unavailable':
      return 'Device inventory is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update devices right now.';
  }
}

export function isBusinessDeviceListStatus(value: string): boolean {
  return (BUSINESS_DEVICE_LIST_STATUSES as readonly string[]).includes(value);
}

/** Available / Unmapped inventory rows may be assigned to an Agent. */
export function isBusinessDeviceAssignable(status: string): boolean {
  return status === 'Available' || status === 'Unmapped';
}

export function parseBusinessDeviceListItem(
  value: unknown
): BusinessDeviceListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Device payload was malformed.',
    } satisfies BusinessDevicesError;
  }
  const deviceId = asTrimmedString(root.deviceId);
  const deviceModel =
    asTrimmedString(root.deviceModel) || asTrimmedString(root.deviceName);
  const imei1 = asTrimmedString(root.imei1);
  if (!deviceId || !DEVICE_ID_PATTERN.test(deviceId) || !deviceModel || !imei1) {
    throw {
      kind: 'service_unavailable',
      message: 'Device response was missing required identity fields.',
    } satisfies BusinessDevicesError;
  }
  const serialNumber = asTrimmedString(root.serialNumber) || imei1;
  return {
    deviceId,
    deviceName: asTrimmedString(root.deviceName) || deviceModel,
    deviceModel,
    deviceType: asTrimmedString(root.deviceType) || 'POS Terminal',
    imei1,
    serialNumber,
    status: asTrimmedString(root.status) || 'Available',
    allocatedBusinessId: asTrimmedString(root.allocatedBusinessId),
    storeId: readNullableString(root.storeId),
    storeName: readNullableString(root.storeName),
    boothId: readNullableString(root.boothId),
    boothName: readNullableString(root.boothName),
    assignedStaffId: readNullableString(root.assignedStaffId),
    assignedStaffName: readNullableString(root.assignedStaffName),
    activeDeviceAssignmentId: readNullableString(
      root.activeDeviceAssignmentId
    ),
    registeredAt: readNullableString(root.registeredAt),
    updatedAt: readNullableString(root.updatedAt),
  };
}

export function parseListBusinessDevicesResponse(
  data: unknown
): ListBusinessDevicesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.devices)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid business devices list response.',
    } satisfies BusinessDevicesError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    devices: root.devices.map((item) => parseBusinessDeviceListItem(item)),
    nextPageToken,
  };
}

export function parseBusinessDeviceAssignmentSummary(
  value: unknown
): BusinessDeviceAssignmentSummary {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment payload was malformed.',
    } satisfies BusinessDevicesError;
  }
  const assignmentId = asTrimmedString(root.assignmentId);
  const deviceId = asTrimmedString(root.deviceId);
  const businessId = asTrimmedString(root.businessId);
  const staffId = asTrimmedString(root.staffId);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  if (
    !assignmentId ||
    !DEVICE_ASSIGNMENT_ID_PATTERN.test(assignmentId) ||
    !DEVICE_ID_PATTERN.test(deviceId) ||
    !businessId ||
    !staffId ||
    !storeId ||
    !boothId
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment response was incomplete.',
    } satisfies BusinessDevicesError;
  }
  return {
    assignmentId,
    deviceId,
    businessId,
    staffId,
    staffName: asTrimmedString(root.staffName) || staffId,
    storeId,
    storeName: asTrimmedString(root.storeName) || storeId,
    boothId,
    boothName: asTrimmedString(root.boothName) || boothId,
    isActive: root.isActive === true,
    reason: readNullableString(root.reason),
    effectiveFrom:
      asTrimmedString(root.effectiveFrom) || new Date().toISOString(),
    effectiveTo: readNullableString(root.effectiveTo),
  };
}

export function parseAssignBusinessDeviceToAgentResponse(
  data: unknown
): AssignBusinessDeviceToAgentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty assign device response.',
    } satisfies BusinessDevicesError;
  }
  return {
    device: parseBusinessDeviceListItem(root.device),
    assignment: parseBusinessDeviceAssignmentSummary(root.assignment),
    created: root.created === true,
  };
}

export function parseUnmapBusinessDeviceResponse(
  data: unknown
): UnmapBusinessDeviceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty unmap device response.',
    } satisfies BusinessDevicesError;
  }
  return {
    device: parseBusinessDeviceListItem(root.device),
    closedAssignment: parseBusinessDeviceAssignmentSummary(
      root.closedAssignment
    ),
    created: root.created === true,
  };
}

export function parseReassignBusinessDeviceToAgentResponse(
  data: unknown
): ReassignBusinessDeviceToAgentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty reassign device response.',
    } satisfies BusinessDevicesError;
  }
  return {
    device: parseBusinessDeviceListItem(root.device),
    assignment: parseBusinessDeviceAssignmentSummary(root.assignment),
    closedAssignment: parseBusinessDeviceAssignmentSummary(
      root.closedAssignment
    ),
    created: root.created === true,
  };
}

export function mapBusinessDevicesError(err: unknown): BusinessDevicesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessDevicesError).message === 'string'
  ) {
    return err as BusinessDevicesError;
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
        deviceId: asTrimmedString(detailsRec.deviceId) || undefined,
        assignedStaffId:
          asTrimmedString(detailsRec.assignedStaffId) || undefined,
        expectedAssignmentId:
          asTrimmedString(detailsRec.expectedAssignmentId) || undefined,
        currentAssignmentId:
          asTrimmedString(detailsRec.currentAssignmentId) || undefined,
        status: asTrimmedString(detailsRec.status) || undefined,
      }
    : undefined;

  const kindMap: Record<string, BusinessDevicesErrorKind> = {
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
      businessDevicesErrorMessage(kind === 'unknown' ? 'unknown' : kind),
    details,
  };
}

export function isDeviceAssignedToOtherAgentError(
  err: BusinessDevicesError
): boolean {
  return (
    err.kind === 'already_exists' &&
    (err.details?.reason === 'device_assigned_to_other_agent' ||
      err.message.toLowerCase().includes('already assigned'))
  );
}

/** Optimistic concurrency miss — reload device before submitting again. */
export function isStaleDeviceAssignmentError(
  err: BusinessDevicesError
): boolean {
  return (
    err.kind === 'aborted' &&
    (err.details?.reason === 'stale_device_assignment' ||
      err.message.toLowerCase().includes('assignment changed'))
  );
}
