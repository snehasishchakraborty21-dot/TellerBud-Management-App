/** Directory row from us-central1 listBusinessStaff / createBusinessStaff. */
export interface BusinessStaffListItem {
  staffId: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone: string | null;
  role: 'business_admin' | 'agent' | string;
  status: 'Active' | 'Inactive' | 'Suspended' | string;
  /** Null until Booth Assignment workflow. */
  storeId: string | null;
  boothId: string | null;
  /** Optimistic concurrency token for assign / move / unassign. */
  assignmentVersion: number;
  /**
   * Profile concurrency token for Agent edit/status/passcode.
   * Null when the server omitted it — never invent a version.
   */
  profileVersion: number | null;
  passcodeSet: boolean;
  /** True when Auth identity + agents roster are linked. */
  authProvisioned: boolean;
  createdAt: string | null;
}

export interface ListBusinessStaffResponse {
  staff: BusinessStaffListItem[];
  nextPageToken: string | null;
}

export interface CreateBusinessStaffResponse {
  staff: BusinessStaffListItem;
}

export interface CreateBusinessStaffInput {
  firstName: string;
  lastName: string;
  email: string;
  role: 'business_admin' | 'agent';
  /** Digit string — keep as string so leading zeros survive. Never log/store. */
  passcode: string;
  username?: string;
  phone?: string;
}

export interface AssignBusinessStaffToBoothInput {
  staffId: string;
  storeId: string;
  boothId: string;
  reason?: string;
  expectedAssignmentVersion: number;
}

export interface UnassignBusinessStaffFromBoothInput {
  staffId: string;
  reason?: string;
  expectedAssignmentVersion: number;
}

export interface StaffAssignmentSummary {
  assignmentId: string | null;
  staffId: string;
  storeId: string | null;
  boothId: string | null;
  storeName: string | null;
  boothName: string | null;
  isActive: boolean;
  reason: string | null;
  effectiveFrom: string | null;
  assignmentVersion: number;
}

export interface StaffAssignmentCountsDelta {
  previousStoreId: string | null;
  previousStoreAssignedStaffCount: number | null;
  previousBoothId: string | null;
  previousBoothAssignedStaffCount: number | null;
  storeId: string | null;
  storeAssignedStaffCount: number | null;
  boothId: string | null;
  boothAssignedStaffCount: number | null;
}

export interface MutateStaffAssignmentResponse {
  staff: BusinessStaffListItem;
  assignment: StaffAssignmentSummary;
  counts: StaffAssignmentCountsDelta;
  /** False when the request matched the already-saved assignment (retry). */
  created: boolean;
}

export interface ProvisionBusinessAgentAuthInput {
  staffId: string;
}

/**
 * provisionBusinessAgentAuth receipt.
 * Prefer publicAgentId in the UI; never surface authUid.
 */
export interface ProvisionBusinessAgentAuthResponse {
  staffId: string;
  /** Internal Firebase Auth UID — do not display. */
  authUid: string;
  /** Canonical Agent ID shown to Owners (TB-AGT-######). */
  publicAgentId: string;
  businessId: string;
  storeId: string | null;
  boothId: string | null;
  authProvisioned: true;
  /** False when Auth was already fully linked (idempotent retry). */
  created: boolean;
  staff: BusinessStaffListItem;
}

export const BUSINESS_STAFF_ID_PATTERN = /^(TB-AGT|TB-BAD)-\d{6}$/;
export const AGENT_STAFF_ID_PATTERN = /^TB-AGT-\d{6}$/;
export const BUSINESS_ADMIN_STAFF_ID_PATTERN = /^TB-BAD-\d{6}$/;

export interface ProvisionBusinessAdminAuthInput {
  staffId: string;
}

/**
 * provisionBusinessAdminAuth receipt.
 * Prefer publicBusinessAdminId in the UI; never surface authUid.
 */
export interface ProvisionBusinessAdminAuthResponse {
  staffId: string;
  /** Internal Firebase Auth UID — do not display. */
  authUid: string;
  /** Canonical Business Admin ID shown to Owners (TB-BAD-######). */
  publicBusinessAdminId: string;
  businessId: string;
  authProvisioned: true;
  /** False when Auth was already fully linked (idempotent retry). */
  created: boolean;
  staff: BusinessStaffListItem;
}

export const DEFAULT_BUSINESS_STAFF_PAGE_SIZE = 20;
export const MAX_BUSINESS_STAFF_PAGE_SIZE = 50;

/**
 * Live Owner Staff Assignments follows listBusinessStaff nextPageToken at
 * MAX_BUSINESS_STAFF_PAGE_SIZE (50) rows per page, and no further.
 * 20 pages cover 1,000 staff. A token after the last allowed page, or a
 * repeated token, is an error — the caller must not show a partial directory.
 */
export const MAX_BUSINESS_STAFF_ASSIGNMENT_PAGES = 20;

export const BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE =
  'Staff assignments could not be loaded because the directory repeated a page. Retry to load the full list.';

export const BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE =
  'Staff assignments could not be loaded in full. Retry to load the directory again.';

export const AGENT_PASSCODE_DIGIT_COUNT = 4;
export const MIN_BUSINESS_ADMIN_PASSCODE_DIGITS = 5;
export const MAX_BUSINESS_ADMIN_PASSCODE_DIGITS = 12;
export const BUSINESS_STAFF_NAME_MAX_LENGTH = 80;
export const BUSINESS_STAFF_EMAIL_MAX_LENGTH = 254;
export const BUSINESS_AGENT_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const BUSINESS_AGENT_PHONE_PATTERN = /^\+260\d{9}$/;

/** updateBusinessAgentStaff — name/contact only. */
export interface UpdateBusinessAgentStaffInput {
  staffId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  expectedProfileVersion?: number | null;
}

export interface UpdateBusinessAgentStaffResponse {
  staff: BusinessStaffListItem;
  /** False when request matched already-saved profile (idempotent retry). */
  created: boolean;
}

/** setBusinessAgentStaffStatus — Active ↔ Inactive only. */
export type BusinessAgentStaffStatusTarget = 'Active' | 'Inactive';

export interface SetBusinessAgentStaffStatusInput {
  staffId: string;
  status: BusinessAgentStaffStatusTarget;
  reason?: string | null;
  expectedProfileVersion?: number | null;
}

export interface SetBusinessAgentStaffStatusResponse {
  staff: BusinessStaffListItem;
  /** False when staff already had the requested status (retry). */
  created: boolean;
}

/**
 * resetBusinessAgentStaffPasscode — never returns the passcode.
 * Reason is required by the backend.
 */
export interface ResetBusinessAgentStaffPasscodeInput {
  staffId: string;
  newPasscode: string;
  reason: string;
  expectedProfileVersion?: number | null;
}

export interface ResetBusinessAgentStaffPasscodeResponse {
  staffId: string;
  passcodeReset: true;
  profileVersion: number;
}

/** updateBusinessAdminStaff — name/contact only (Owner path). */
export interface UpdateBusinessAdminStaffInput {
  staffId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  expectedProfileVersion?: number | null;
}

export interface UpdateBusinessAdminStaffResponse {
  staff: BusinessStaffListItem;
  /** False when request matched already-saved profile (idempotent retry). */
  created: boolean;
}

/** setBusinessAdminStaffStatus — Active ↔ Inactive only. */
export type BusinessAdminStaffStatusTarget = 'Active' | 'Inactive';

export interface SetBusinessAdminStaffStatusInput {
  staffId: string;
  status: BusinessAdminStaffStatusTarget;
  reason?: string | null;
  expectedProfileVersion?: number | null;
}

export interface SetBusinessAdminStaffStatusResponse {
  staff: BusinessStaffListItem;
  /** False when staff already had the requested status (retry). */
  created: boolean;
}

/**
 * resetBusinessAdminStaffPasscode — never returns the passcode.
 * Reason is required by the backend.
 */
export interface ResetBusinessAdminStaffPasscodeInput {
  staffId: string;
  newPasscode: string;
  reason: string;
  expectedProfileVersion?: number | null;
}

export interface ResetBusinessAdminStaffPasscodeResponse {
  staffId: string;
  passcodeReset: true;
  profileVersion: number;
}

export type BusinessStaffErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'already_exists'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessStaffError {
  kind: BusinessStaffErrorKind;
  message: string;
  code?: string;
}
