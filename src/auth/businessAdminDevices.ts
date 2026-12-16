import type {
  AssignBusinessAdminDeviceToAgentResponse,
  BusinessAdminDeviceAssignmentSummary,
  BusinessAdminDevicePlacementView,
  BusinessAdminDeviceStatus,
  BusinessAdminDeviceView,
  BusinessAdminDevicesError,
  BusinessAdminDevicesErrorKind,
  GetBusinessAdminDeviceResponse,
  ListBusinessAdminDevicesResponse,
  ReassignBusinessAdminDeviceToAgentResponse,
  UnmapBusinessAdminDeviceResponse,
} from '../types/businessAdminDevices';
import {
  BA_DEVICE_ASSIGNMENT_ID_PATTERN,
  BA_DEVICE_ID_PATTERN,
  BA_DEVICE_LIST_STATUSES,
  BA_DEVICE_STAFF_ID_PATTERN,
} from '../types/businessAdminDevices';
import type { BusinessAdminStaffView } from '../types/businessAdminStaff';
import {
  BA_STAFF_ROLE_AGENT,
  BA_STAFF_STATUS_ACTIVE,
} from '../types/businessAdminStaff';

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

export function isBusinessAdminDeviceListStatus(
  value: string
): value is BusinessAdminDeviceStatus {
  return (BA_DEVICE_LIST_STATUSES as readonly string[]).includes(value);
}

export function businessAdminDevicesErrorMessage(
  kind: BusinessAdminDevicesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Device Management.';
    case 'permission':
      return 'This account is not authorised to manage devices for this Business.';
    case 'not_found':
      return 'Device was not found for this Business Admin.';
    case 'already_exists':
      return 'This device is already assigned to another Agent. Refresh and try again.';
    case 'invalid_argument':
      return 'Invalid device request.';
    case 'failed_precondition':
      return 'Device cannot be updated in its current state. Refresh and try again.';
    case 'aborted':
      return 'Device assignment changed since this request was prepared. Refresh and try again.';
    case 'service_unavailable':
      return 'Device Management is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update Device Management right now. Please try again.';
  }
}

export function mapBusinessAdminDevicesError(
  err: unknown
): BusinessAdminDevicesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminDevicesError).message === 'string'
  ) {
    return err as BusinessAdminDevicesError;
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

  const kindMap: Record<string, BusinessAdminDevicesErrorKind> = {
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

  if (normalized === 'not-found' || /not found|decommissioned|foreign/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message:
        messageFromServer.trim() ||
        businessAdminDevicesErrorMessage('not_found'),
      code: normalized || code || undefined,
      details,
    };
  }

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer.trim() ||
      businessAdminDevicesErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
    details,
  };
}

export function isBaDeviceAssignedToOtherAgentError(
  err: BusinessAdminDevicesError
): boolean {
  return (
    err.kind === 'already_exists' &&
    (err.details?.reason === 'device_assigned_to_other_agent' ||
      err.message.toLowerCase().includes('already assigned'))
  );
}

/** Optimistic concurrency miss — reload device before submitting again. */
export function isBaStaleDeviceAssignmentError(
  err: BusinessAdminDevicesError
): boolean {
  return (
    err.kind === 'aborted' &&
    (err.details?.reason === 'stale_device_assignment' ||
      err.message.toLowerCase().includes('assignment changed'))
  );
}

/** Available / Unmapped inventory may receive a first assignment. */
export function isBusinessAdminDeviceAssignable(status: string): boolean {
  return status === 'Available' || status === 'Unmapped';
}

export function canBusinessAdminAssignDevice(
  device: Pick<BusinessAdminDeviceView, 'status' | 'assignedStaffId'>
): boolean {
  return (
    isBusinessAdminDeviceAssignable(device.status) && !device.assignedStaffId
  );
}

export function canBusinessAdminReassignOrUnmapDevice(
  device: Pick<
    BusinessAdminDeviceView,
    'status' | 'activeDeviceAssignmentId' | 'assignedStaffId'
  >
): boolean {
  return (
    device.status === 'Assigned' &&
    Boolean(device.assignedStaffId) &&
    Boolean(device.activeDeviceAssignmentId?.trim()) &&
    BA_DEVICE_ASSIGNMENT_ID_PATTERN.test(
      device.activeDeviceAssignmentId!.trim()
    )
  );
}

/**
 * Client eligibility preview for Agent device targets.
 * Backend remains authoritative (Active Agent + Active Store/Booth).
 */
export function isEligibleBaDeviceAssignAgent(
  staff: Pick<
    BusinessAdminStaffView,
    'role' | 'status' | 'staffId' | 'storeId' | 'boothId'
  >
): boolean {
  return (
    staff.role === BA_STAFF_ROLE_AGENT &&
    staff.status === BA_STAFF_STATUS_ACTIVE &&
    BA_DEVICE_STAFF_ID_PATTERN.test(staff.staffId) &&
    Boolean(staff.storeId?.trim()) &&
    Boolean(staff.boothId?.trim())
  );
}

/**
 * Public actor label for BA device UI.
 * Never label a BA actor as "Business Owner" because legacy fields are
 * named *ByOwnerId — use the public staff/admin id or supplied display name.
 */
export function formatBaDevicePublicActorLabel(input: {
  publicActorId?: string | null;
  displayName?: string | null;
  legacyByOwnerIdField?: string | null;
}): string {
  const name = input.displayName?.trim();
  if (name && !/^business\s*owner$/i.test(name)) return name;
  const publicId = input.publicActorId?.trim();
  if (publicId) return publicId;
  const legacy = input.legacyByOwnerIdField?.trim();
  if (legacy) return legacy;
  return 'Business Admin';
}

function parseVerifiedPlacement(
  root: Record<string, unknown>,
  placementVerified: boolean
): BusinessAdminDevicePlacementView | null {
  if (!placementVerified) return null;
  return {
    storeId: readNullableString(root.storeId),
    storeName: readNullableString(root.storeName),
    boothId: readNullableString(root.boothId),
    boothName: readNullableString(root.boothName),
  };
}

/**
 * Parse one allowlisted BA device row.
 * Returns null for unmappable / Decommissioned / foreign shapes (skipped in
 * list; get throws). Never keeps store/booth names when placement is unverified.
 */
export function parseBusinessAdminDeviceView(
  value: unknown
): BusinessAdminDeviceView | null {
  const root = asRecord(value);
  if (!root) return null;

  const deviceId = asTrimmedString(root.deviceId);
  if (!deviceId || !BA_DEVICE_ID_PATTERN.test(deviceId)) return null;

  const statusRaw = asTrimmedString(root.status);
  if (!statusRaw || !isBusinessAdminDeviceListStatus(statusRaw)) {
    // Decommissioned and any other status are not BA-listable.
    return null;
  }

  const deviceModel =
    asTrimmedString(root.deviceModel) || asTrimmedString(root.deviceName);
  const imei1 = asTrimmedString(root.imei1);
  if (!deviceModel || !imei1) return null;

  const serialNumber = asTrimmedString(root.serialNumber) || imei1;
  const assignedStaffId = readNullableString(root.assignedStaffId);
  const assignedStaffName = readNullableString(root.assignedStaffName);

  // Explicit server flag wins. Without it, treat complete store+booth names
  // with an assigned Staff as verified; otherwise placement is unavailable.
  let placementVerified = false;
  if (root.placementVerified === true) {
    placementVerified = true;
  } else if (root.placementVerified === false) {
    placementVerified = false;
  } else if (assignedStaffId) {
    const storeName = readNullableString(root.storeName);
    const boothName = readNullableString(root.boothName);
    placementVerified = !!(storeName || boothName);
  }

  // Never retain stale store/booth when placement is not verified.
  const placement = parseVerifiedPlacement(root, placementVerified);

  return {
    deviceId,
    deviceName: asTrimmedString(root.deviceName) || deviceModel,
    deviceModel,
    deviceType: asTrimmedString(root.deviceType) || 'POS Terminal',
    imei1,
    serialNumber,
    status: statusRaw,
    assignedStaffId,
    assignedStaffName,
    activeDeviceAssignmentId: readNullableString(
      root.activeDeviceAssignmentId
    ),
    placementVerified,
    placement,
    registeredAt: readNullableString(root.registeredAt),
    updatedAt: readNullableString(root.updatedAt),
  };
}

export function parseListBusinessAdminDevicesResponse(
  data: unknown
): ListBusinessAdminDevicesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.devices)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminDevices response.',
    } satisfies BusinessAdminDevicesError;
  }
  const devices: BusinessAdminDeviceView[] = [];
  for (const item of root.devices) {
    const mapped = parseBusinessAdminDeviceView(item);
    if (mapped) devices.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { devices, nextPageToken };
}

export function parseGetBusinessAdminDeviceResponse(
  data: unknown
): GetBusinessAdminDeviceResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminDevice response.',
    } satisfies BusinessAdminDevicesError;
  }
  const device = parseBusinessAdminDeviceView(root.device);
  if (!device) {
    throw {
      kind: 'not_found',
      message: businessAdminDevicesErrorMessage('not_found'),
    } satisfies BusinessAdminDevicesError;
  }
  return { device };
}

export function formatBusinessAdminUnmapSuccessMessage(
  deviceId: string
): string {
  return `Device ${deviceId} unmapped and returned to Business inventory.`;
}

export function formatBaDeviceAssignment(
  device: Pick<
    BusinessAdminDeviceView,
    'assignedStaffId' | 'assignedStaffName'
  >
): string {
  if (!device.assignedStaffId) return 'Unassigned';
  return (
    device.assignedStaffName?.trim() || device.assignedStaffId
  );
}

/**
 * Verified current Staff placement, or honest unavailable / unassigned copy.
 * Never invents store/booth names from catalogs.
 */
export function formatBaDevicePlacement(
  device: BusinessAdminDeviceView
): string {
  if (!device.assignedStaffId) return 'Unassigned';
  if (!device.placementVerified || !device.placement) {
    return 'Placement unavailable';
  }
  const store =
    device.placement.storeName?.trim() ||
    device.placement.storeId?.trim() ||
    null;
  const booth =
    device.placement.boothName?.trim() ||
    device.placement.boothId?.trim() ||
    null;
  if (!store && !booth) return 'Placement unavailable';
  if (store && booth) return `${booth} · ${store}`;
  return booth || store || 'Placement unavailable';
}

export function formatBaDeviceIdentifiers(device: {
  deviceType: string;
  imei1: string;
  serialNumber: string;
}): string {
  const serial =
    device.serialNumber && device.serialNumber !== device.imei1
      ? ` · SN ${device.serialNumber}`
      : '';
  return `${device.deviceType} · IMEI1 ${device.imei1}${serial}`;
}

export const LIVE_BA_DEVICES_SCOPE_LABEL =
  'Devices allocated to your business.';

export const LIVE_BA_DEVICES_READ_ONLY_NOTE =
  'Register, maintenance/status change, decommission, and delete remain unavailable. Assign, Reassign, and Unmap for eligible Agents are available here.';

export const LIVE_BA_DEVICES_PLACEMENT_NOTE =
  'Current store/booth is shown only when Staff placement is verified. Assigned Staff without verified placement shows the Staff ID with placement unavailable — stale store/booth names are never shown as current.';

export function parseBusinessAdminDeviceAssignmentSummary(
  value: unknown
): BusinessAdminDeviceAssignmentSummary | null {
  const root = asRecord(value);
  if (!root) return null;
  const assignmentId = asTrimmedString(root.assignmentId);
  const deviceId = asTrimmedString(root.deviceId);
  const businessId = asTrimmedString(root.businessId);
  const staffId = asTrimmedString(root.staffId);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  if (
    !assignmentId ||
    !BA_DEVICE_ASSIGNMENT_ID_PATTERN.test(assignmentId) ||
    !BA_DEVICE_ID_PATTERN.test(deviceId) ||
    !businessId ||
    !BA_DEVICE_STAFF_ID_PATTERN.test(staffId) ||
    !storeId ||
    !boothId
  ) {
    return null;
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

/**
 * Map a mutation device payload into the BA device view.
 * Prefer explicit placementVerified; otherwise treat store+booth names with
 * assigned staff as verified for post-mutation refresh.
 */
function parseMutationDeviceView(value: unknown): BusinessAdminDeviceView | null {
  const parsed = parseBusinessAdminDeviceView(value);
  if (parsed) return parsed;
  // Assigned responses may briefly omit list-status filtering edge cases —
  // still reject Decommissioned / invalid ids via the primary parser.
  return null;
}

export function parseAssignBusinessAdminDeviceToAgentResponse(
  data: unknown
): AssignBusinessAdminDeviceToAgentResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid assignBusinessAdminDeviceToAgent response.',
    } satisfies BusinessAdminDevicesError;
  }
  const device = parseMutationDeviceView(root.device);
  const assignment = parseBusinessAdminDeviceAssignmentSummary(root.assignment);
  if (!device || !assignment) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid assignBusinessAdminDeviceToAgent response.',
    } satisfies BusinessAdminDevicesError;
  }
  return { device, assignment, created: root.created };
}

export function parseReassignBusinessAdminDeviceToAgentResponse(
  data: unknown
): ReassignBusinessAdminDeviceToAgentResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reassignBusinessAdminDeviceToAgent response.',
    } satisfies BusinessAdminDevicesError;
  }
  const device = parseMutationDeviceView(root.device);
  const assignment = parseBusinessAdminDeviceAssignmentSummary(root.assignment);
  const closedAssignment = parseBusinessAdminDeviceAssignmentSummary(
    root.closedAssignment
  );
  if (!device || !assignment || !closedAssignment) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid reassignBusinessAdminDeviceToAgent response.',
    } satisfies BusinessAdminDevicesError;
  }
  return { device, assignment, closedAssignment, created: root.created };
}

export function parseUnmapBusinessAdminDeviceResponse(
  data: unknown
): UnmapBusinessAdminDeviceResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid unmapBusinessAdminDevice response.',
    } satisfies BusinessAdminDevicesError;
  }
  const device = parseMutationDeviceView(root.device);
  const closedAssignment = parseBusinessAdminDeviceAssignmentSummary(
    root.closedAssignment
  );
  if (!device || !closedAssignment) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid unmapBusinessAdminDevice response.',
    } satisfies BusinessAdminDevicesError;
  }
  return { device, closedAssignment, created: root.created };
}

/** Compare get detail assignment facts for ambiguous-outcome reconciliation. */
export function baDeviceAssignmentMatchesTarget(
  device: BusinessAdminDeviceView,
  target: { staffId: string | null; assigned: boolean }
): boolean {
  if (!target.assigned) {
    return (
      !device.assignedStaffId &&
      device.status !== 'Assigned' &&
      !device.activeDeviceAssignmentId
    );
  }
  return (
    device.status === 'Assigned' &&
    device.assignedStaffId === target.staffId &&
    Boolean(device.activeDeviceAssignmentId)
  );
}
