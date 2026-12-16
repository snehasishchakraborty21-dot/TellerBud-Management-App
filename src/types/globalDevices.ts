/** Super Admin Global Device Repository (us-central1). */

export const DEVICE_ID_PATTERN = /^TB-DEV-\d{6}$/;
export const IMEI_PATTERN = /^\d{15}$/;
export const BUSINESS_ID_PATTERN = /^TB-BIZ-\d{6}$/;

export const DEFAULT_GLOBAL_DEVICES_PAGE_SIZE = 20;
export const MAX_GLOBAL_DEVICES_PAGE_SIZE = 50;
export const DEFAULT_GLOBAL_DEVICE_MAINTENANCE_PAGE_SIZE = 20;
export const MAX_GLOBAL_DEVICE_MAINTENANCE_PAGE_SIZE = 50;
/** Bound on following maintenance-history page tokens for one device. */
export const MAX_GLOBAL_DEVICE_MAINTENANCE_HISTORY_PAGES = 40;
export const MAX_DEVICE_ALLOCATION_QUANTITY = 50;
export const MAX_DEVICE_MODEL_LENGTH = 200;
export const MAX_HEADWIND_MDM_DEVICE_ID_LENGTH = 128;

export const DEVICE_MAINTENANCE_ID_PATTERN = /^TB-MNT-\d{6}$/;
export const MAX_MAINTENANCE_NOTES_LENGTH = 2000;
export const MAX_MAINTENANCE_RESOLUTION_NOTES_LENGTH = 2000;
export const MIN_OTHER_MAINTENANCE_NOTES_LENGTH = 5;

/** Backend-approved maintenance reasons for markGlobalDeviceUnderMaintenance. */
export const GLOBAL_MAINTENANCE_REASONS = [
  'Hardware Fault',
  'Software Issue',
  'Network or Connectivity Issue',
  'Battery or Power Issue',
  'Physical Damage',
  'Scheduled Maintenance',
  'Security Inspection',
  'Other',
] as const;

export type GlobalMaintenanceReason =
  (typeof GLOBAL_MAINTENANCE_REASONS)[number];

export const DEVICE_MAINTENANCE_RETURN_OPTIONS = {
  AVAILABLE_DEPOT: 'AVAILABLE_DEPOT',
  RESTORE_PREVIOUS: 'RESTORE_PREVIOUS',
} as const;

export type DeviceMaintenanceReturnOption =
  (typeof DEVICE_MAINTENANCE_RETURN_OPTIONS)[keyof typeof DEVICE_MAINTENANCE_RETURN_OPTIONS];

export const DEVICE_STATUSES_ELIGIBLE_FOR_MAINTENANCE = [
  'Available',
  'Assigned',
  'Unmapped',
  'Inactive',
] as const;

export type DeviceStatusEligibleForMaintenance =
  (typeof DEVICE_STATUSES_ELIGIBLE_FOR_MAINTENANCE)[number];

export const MAX_DECOMMISSION_REASON_LENGTH = 2000;

export const DEVICE_STATUSES_ELIGIBLE_FOR_DECOMMISSION = [
  'Available',
  'Assigned',
  'Unmapped',
  'Inactive',
  'Under Maintenance',
] as const;

export type DeviceStatusEligibleForDecommission =
  (typeof DEVICE_STATUSES_ELIGIBLE_FOR_DECOMMISSION)[number];

export const GLOBAL_DEVICE_TYPES = [
  'POS Terminal',
  'mPOS',
  'Biometric Scanner',
  'PIN Pad',
  'Smartphone Terminal',
] as const;

export type GlobalDeviceType = (typeof GLOBAL_DEVICE_TYPES)[number];

/** Snapshot frozen when maintenance starts (list/mark/return receipts). */
export interface DevicePreviousAllocationSnapshot {
  businessId: string | null;
  storeId: string | null;
  storeName: string | null;
  boothId: string | null;
  boothName: string | null;
  staffId: string | null;
  staffName: string | null;
  activeDeviceAssignmentId: string | null;
  previousStatus: string;
}

export interface AdminDeviceListItem {
  deviceId: string;
  deviceModel: string;
  deviceName: string;
  deviceType: string;
  imei1: string;
  imei2: string | null;
  headwindMdmDeviceId: string | null;
  status: string;
  allocatedBusinessId: string | null;
  registeredAt: string | null;
  registeredByAdminId: string | null;
  updatedAt: string | null;
  currentMaintenanceRecordId: string | null;
  maintenanceReason: string | null;
  maintenanceNotes: string | null;
  maintenanceStartDate: string | null;
  expectedReturnDate: string | null;
  previousAllocationBeforeMaintenance: DevicePreviousAllocationSnapshot | null;
  decommissionReason: string | null;
  decommissionedAt: string | null;
  decommissionedByAdminId: string | null;
}

export interface ListGlobalDevicesResponse {
  devices: AdminDeviceListItem[];
  nextPageToken: string | null;
}

/** Allowlisted Super Admin maintenance-history row. */
export interface AdminDeviceMaintenanceRecord {
  maintenanceRecordId: string;
  deviceId: string;
  deviceName: string | null;
  previousStatus: string | null;
  maintenanceStatus: string | null;
  reason: string;
  notes: string | null;
  startDate: string | null;
  expectedReturnDate: string | null;
  completionDate: string | null;
  resolutionNotes: string | null;
  resultingStatus: string | null;
  returnOption: string | null;
  previousAllocation: DevicePreviousAllocationSnapshot | null;
  resultingAllocation: DevicePreviousAllocationSnapshot | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ListGlobalDeviceMaintenanceRecordsInput {
  deviceId: string;
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListGlobalDeviceMaintenanceRecordsResponse {
  records: AdminDeviceMaintenanceRecord[];
  nextPageToken: string | null;
}

export interface RegisterGlobalDeviceInput {
  deviceModel: string;
  deviceType: GlobalDeviceType | string;
  imei1: string;
  imei2?: string | null;
  headwindMdmDeviceId?: string | null;
}

export interface RegisterGlobalDeviceResponse {
  device: AdminDeviceListItem;
  created: boolean;
}

export interface AllocateGlobalDevicesToBusinessInput {
  businessId: string;
  quantity: number;
  idempotencyKey: string;
}

export interface AllocateGlobalDevicesToBusinessResponse {
  allocationId: string;
  businessId: string;
  quantity: number;
  deviceIds: string[];
  allocatedAt: string;
  /** True when this call performed allocation; false on identical retry. */
  created: boolean;
}

export interface MarkGlobalDeviceUnderMaintenanceInput {
  deviceId: string;
  reason: GlobalMaintenanceReason | string;
  notes?: string | null;
  /** YYYY-MM-DD when provided. */
  expectedReturnDate?: string | null;
  /** Device status when the dialog opened (concurrency). */
  expectedStatus: string;
}

export interface MarkGlobalDeviceUnderMaintenanceResponse {
  device: AdminDeviceListItem;
  maintenanceRecordId: string;
  created: boolean;
}

export interface ReturnGlobalDeviceToServiceInput {
  deviceId: string;
  resolutionNotes: string;
  returnOption: DeviceMaintenanceReturnOption;
  expectedMaintenanceRecordId: string;
}

export interface ReturnGlobalDeviceToServiceResponse {
  device: AdminDeviceListItem;
  maintenanceRecordId: string;
  resultingStatus: string;
  created: boolean;
}

export interface DecommissionGlobalDeviceInput {
  deviceId: string;
  reason: string;
  /** Device status when the dialog opened (concurrency). */
  expectedStatus: string;
}

export interface DecommissionGlobalDeviceResponse {
  device: AdminDeviceListItem;
  created: boolean;
}

export type GlobalDevicesErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'already_exists'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface GlobalDevicesError {
  kind: GlobalDevicesErrorKind;
  message: string;
  code?: string;
  details?: {
    reason?: string;
    required?: number;
    available?: number;
    deviceId?: string;
    expectedStatus?: string;
    currentStatus?: string;
    expectedMaintenanceRecordId?: string;
    currentMaintenanceRecordId?: string;
    status?: string;
  };
}

/** Live Active Business option for the allocation picker. */
export interface ActiveBusinessOption {
  businessId: string;
  businessName: string;
}
