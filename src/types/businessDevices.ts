/** Business Owner Device Allocation inventory (us-central1). */

export const DEVICE_ID_PATTERN = /^TB-DEV-\d{6}$/;
export const AGENT_STAFF_ID_PATTERN = /^TB-AGT-\d{6}$/;
export const DEVICE_ASSIGNMENT_ID_PATTERN = /^TB-DAS-\d{6}$/;

export const DEFAULT_BUSINESS_DEVICES_PAGE_SIZE = 20;
export const MAX_BUSINESS_DEVICES_PAGE_SIZE = 50;

export const BUSINESS_DEVICE_LIST_STATUSES = [
  'Available',
  'Assigned',
  'Unmapped',
  'Under Maintenance',
  'Inactive',
] as const;

export type BusinessDeviceListStatus =
  (typeof BUSINESS_DEVICE_LIST_STATUSES)[number];

/** Owner inventory row from listBusinessDevices / assign receipt. */
export interface BusinessDeviceListItem {
  deviceId: string;
  deviceName: string;
  deviceModel: string;
  deviceType: string;
  /** Canonical IMEI 1. */
  imei1: string;
  /**
   * Saved serial when distinct from IMEI 1.
   * Backend currently aliases serialNumber from imei1.
   */
  serialNumber: string;
  status: string;
  allocatedBusinessId: string;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  activeDeviceAssignmentId: string | null;
  registeredAt: string | null;
  updatedAt: string | null;
}

export interface ListBusinessDevicesResponse {
  devices: BusinessDeviceListItem[];
  nextPageToken: string | null;
}

export interface BusinessDeviceAssignmentSummary {
  assignmentId: string;
  deviceId: string;
  businessId: string;
  staffId: string;
  staffName: string;
  storeId: string;
  storeName: string;
  boothId: string;
  boothName: string;
  isActive: boolean;
  reason: string | null;
  effectiveFrom: string;
  /** Set when the assignment was closed (unmap / reassign). */
  effectiveTo?: string | null;
}

export interface AssignBusinessDeviceToAgentInput {
  deviceId: string;
  staffId: string;
  reason?: string | null;
}

export interface AssignBusinessDeviceToAgentResponse {
  device: BusinessDeviceListItem;
  assignment: BusinessDeviceAssignmentSummary;
  /** False when this Agent already held the device (idempotent retry). */
  created: boolean;
}

export interface UnmapBusinessDeviceInput {
  deviceId: string;
  expectedAssignmentId: string;
  reason?: string | null;
}

export interface UnmapBusinessDeviceResponse {
  device: BusinessDeviceListItem;
  closedAssignment: BusinessDeviceAssignmentSummary;
  /** False when already unmapped for this assignment (idempotent retry). */
  created: boolean;
}

export interface ReassignBusinessDeviceToAgentInput {
  deviceId: string;
  expectedAssignmentId: string;
  staffId: string;
  reason?: string | null;
}

export interface ReassignBusinessDeviceToAgentResponse {
  device: BusinessDeviceListItem;
  assignment: BusinessDeviceAssignmentSummary;
  closedAssignment: BusinessDeviceAssignmentSummary;
  /** False when this reassignment receipt was already saved (retry). */
  created: boolean;
}

export type BusinessDevicesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'already_exists'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessDevicesError {
  kind: BusinessDevicesErrorKind;
  message: string;
  code?: string;
  details?: {
    reason?: string;
    deviceId?: string;
    assignedStaffId?: string;
    expectedAssignmentId?: string;
    currentAssignmentId?: string;
    status?: string;
  };
}
