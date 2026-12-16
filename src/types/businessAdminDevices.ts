/**
 * Business Admin Device Management DTOs
 * (list/get + assign/reassign/unmap BA Agent device callables).
 *
 * Register, maintenance/status change, decommission, and delete remain
 * unavailable for BA. Decommissioned is never a list filter; get of
 * decommissioned / foreign / missing devices surfaces as unavailable detail.
 */

export const BA_DEVICE_ID_PATTERN = /^TB-DEV-\d{6}$/;
export const BA_DEVICE_ASSIGNMENT_ID_PATTERN = /^TB-DAS-\d{6}$/;
export const BA_DEVICE_STAFF_ID_PATTERN = /^TB-AGT-\d{6}$/;

export const DEFAULT_BA_DEVICES_PAGE_SIZE = 20;
export const MAX_BA_DEVICES_PAGE_SIZE = 50;

/** Five supported BA list/filter statuses — Decommissioned excluded. */
export const BA_DEVICE_LIST_STATUSES = [
  'Available',
  'Assigned',
  'Unmapped',
  'Under Maintenance',
  'Inactive',
] as const;

export type BusinessAdminDeviceStatus =
  (typeof BA_DEVICE_LIST_STATUSES)[number];

/**
 * Verified Staff placement snapshot. Only present when the BA callable
 * confirms current placement — never invent store/booth from catalogs.
 */
export interface BusinessAdminDevicePlacementView {
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
}

export interface BusinessAdminDeviceView {
  deviceId: string;
  deviceName: string;
  deviceModel: string;
  deviceType: string;
  /** Canonical IMEI 1. */
  imei1: string;
  serialNumber: string;
  status: BusinessAdminDeviceStatus;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  activeDeviceAssignmentId: string | null;
  /**
   * True only when the server returned verified current Staff placement.
   * When false with an assigned Staff ID, UI shows Staff + placement unavailable
   * and must not render stale store/booth names.
   */
  placementVerified: boolean;
  /** Populated only when placementVerified is true. */
  placement: BusinessAdminDevicePlacementView | null;
  registeredAt: string | null;
  updatedAt: string | null;
}

export interface ListBusinessAdminDevicesResponse {
  devices: BusinessAdminDeviceView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminDeviceResponse {
  device: BusinessAdminDeviceView;
}

export interface ListBusinessAdminDevicesInput {
  status?: BusinessAdminDeviceStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminDevicesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'already_exists'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminDevicesErrorDetails {
  reason?: string;
  deviceId?: string;
  assignedStaffId?: string;
  expectedAssignmentId?: string;
  currentAssignmentId?: string;
  status?: string;
}

export interface BusinessAdminDevicesError {
  kind: BusinessAdminDevicesErrorKind;
  message: string;
  code?: string;
  details?: BusinessAdminDevicesErrorDetails;
}

/** Assignment receipt from BA device assign/reassign/unmap. */
export interface BusinessAdminDeviceAssignmentSummary {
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
  effectiveTo: string | null;
}

export interface AssignBusinessAdminDeviceToAgentInput {
  deviceId: string;
  staffId: string;
  reason?: string | null;
}

export interface AssignBusinessAdminDeviceToAgentResponse {
  device: BusinessAdminDeviceView;
  assignment: BusinessAdminDeviceAssignmentSummary;
  /** False when this Agent already held the device (idempotent retry). */
  created: boolean;
}

export interface ReassignBusinessAdminDeviceToAgentInput {
  deviceId: string;
  expectedAssignmentId: string;
  staffId: string;
  reason?: string | null;
}

export interface ReassignBusinessAdminDeviceToAgentResponse {
  device: BusinessAdminDeviceView;
  assignment: BusinessAdminDeviceAssignmentSummary;
  closedAssignment: BusinessAdminDeviceAssignmentSummary;
  created: boolean;
}

export interface UnmapBusinessAdminDeviceInput {
  deviceId: string;
  expectedAssignmentId: string;
  reason?: string | null;
}

export interface UnmapBusinessAdminDeviceResponse {
  device: BusinessAdminDeviceView;
  closedAssignment: BusinessAdminDeviceAssignmentSummary;
  created: boolean;
}
