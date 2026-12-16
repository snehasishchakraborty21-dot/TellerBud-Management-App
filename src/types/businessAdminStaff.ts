/**
 * Business Admin staff directory DTOs
 * (list/get + create/assign/update/status/passcode-reset/provision Agent callables).
 *
 * Privacy-minimized list rows: never display passcode/authUid.
 * Email/phone/profileVersion may be present from get/mutate responses for
 * Agent edit/status/passcode controls — never invent versions.
 * BA staff create, role change, unassign, BA Auth provision, deletion unavailable.
 * Agent Auth provision uses provisionBusinessAdminAgentAuth ({ staffId } only).
 */

export const BA_STAFF_STATUS_ACTIVE = 'Active' as const;
export const BA_STAFF_STATUS_INACTIVE = 'Inactive' as const;
export const BA_STAFF_STATUS_SUSPENDED = 'Suspended' as const;

export const BA_STAFF_ACCOUNT_STATUSES = [
  BA_STAFF_STATUS_ACTIVE,
  BA_STAFF_STATUS_INACTIVE,
  BA_STAFF_STATUS_SUSPENDED,
] as const;

export type BusinessAdminStaffAccountStatus =
  (typeof BA_STAFF_ACCOUNT_STATUSES)[number];

export const BA_STAFF_ROLE_BUSINESS_ADMIN = 'business_admin' as const;
export const BA_STAFF_ROLE_AGENT = 'agent' as const;

export const BA_STAFF_ROLES = [
  BA_STAFF_ROLE_BUSINESS_ADMIN,
  BA_STAFF_ROLE_AGENT,
] as const;

export type BusinessAdminStaffRole = (typeof BA_STAFF_ROLES)[number];

export const DEFAULT_BA_STAFF_PAGE_SIZE = 20;
export const MAX_BA_STAFF_PAGE_SIZE = 50;

/** Canonical public staff IDs: TB-BAD-###### or TB-AGT-###### */
export const BA_STAFF_ID_PATTERN = /^(TB-AGT|TB-BAD)-\d{6}$/;

/** Agent staff IDs only — assign/move targets. */
export const BA_AGENT_STAFF_ID_PATTERN = /^TB-AGT-\d{6}$/;

export interface BusinessAdminStaffView {
  staffId: string;
  firstName: string;
  lastName: string;
  role: BusinessAdminStaffRole | string;
  status: BusinessAdminStaffAccountStatus | string;
  storeId: string | null;
  boothId: string | null;
  /** Present when server returns frozen/current placement names. */
  storeName: string | null;
  boothName: string | null;
  /**
   * Optimistic concurrency token from the server when provided.
   * Null when omitted — never invent a version for assign.
   */
  assignmentVersion: number | null;
  /**
   * Profile concurrency token for edit/status/passcode.
   * Null when omitted — never invent a version.
   */
  profileVersion: number | null;
  /** Present on get/mutate when server returns contact fields. */
  email: string | null;
  phone: string | null;
  /**
   * True when Auth is linked for this staff row.
   * False when omitted or explicitly false — never invent true.
   */
  authProvisioned: boolean;
  createdAt: string | null;
}

export interface ListBusinessAdminStaffResponse {
  staff: BusinessAdminStaffView[];
  nextPageToken: string | null;
}

export interface GetBusinessAdminStaffResponse {
  staff: BusinessAdminStaffView;
}

export interface ListBusinessAdminStaffInput {
  role?: BusinessAdminStaffRole | null;
  status?: BusinessAdminStaffAccountStatus | null;
  pageSize?: number;
  pageToken?: string | null;
}

export type BusinessAdminStaffErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'aborted'
  | 'already_exists'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminStaffError {
  kind: BusinessAdminStaffErrorKind;
  message: string;
  code?: string;
}

/** Client form → createBusinessAdminAgentStaff. Role is server-fixed to agent. */
export interface CreateBusinessAdminAgentStaffInput {
  firstName: string;
  lastName: string;
  /** Optional; server derives from names when omitted/blank. */
  username?: string;
  email: string;
  /** Optional Zambian +260… when provided. */
  phone?: string;
  /** Exactly four digits; never trim (preserve leading zeros). Never log/store. */
  passcode: string;
  /** Opaque 8–128 URL-safe key bound to one create intent. */
  idempotencyKey: string;
}

export interface CreateBusinessAdminAgentStaffResponse {
  staff: BusinessAdminStaffView;
  /** False when this call was an identical idempotent retry. */
  created: boolean;
}

export const BA_AGENT_CREATE_OWNER_PROVISION_NOTE =
  'Provision Agent Account before Agent sign-in.';

/** Client → provisionBusinessAdminAgentAuth. Never send businessId or role. */
export interface ProvisionBusinessAdminAgentAuthInput {
  staffId: string;
}

/**
 * provisionBusinessAdminAgentAuth receipt.
 * Prefer publicAgentId in the UI; never surface authUid (not returned).
 */
export interface ProvisionBusinessAdminAgentAuthResponse {
  staffId: string;
  /** Canonical Agent ID shown after success (TB-AGT-######). */
  publicAgentId: string;
  businessId: string;
  storeId: string | null;
  boothId: string | null;
  authProvisioned: true;
  /** False when Auth was already fully linked (idempotent retry). */
  created: boolean;
  staff: BusinessAdminStaffView;
}

export const BA_AGENT_PASSCODE_DIGIT_COUNT = 4;
export const BA_STAFF_NAME_MAX_LENGTH = 100;
export const BA_STAFF_EMAIL_MAX_LENGTH = 200;
export const BA_STAFF_USERNAME_MAX_LENGTH = 80;
export const BA_AGENT_CREATE_IDEMPOTENCY_KEY_PATTERN =
  /^[A-Za-z0-9_-]{8,128}$/;
export const BA_AGENT_CREATE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const BA_AGENT_CREATE_USERNAME_PATTERN = /^[a-z0-9._-]{2,80}$/;
export const BA_AGENT_CREATE_PHONE_PATTERN = /^\+260\d{9}$/;

export interface AssignBusinessAdminStaffToBoothInput {
  staffId: string;
  storeId: string;
  boothId: string;
  reason?: string;
  /** Omit when the BA staff read did not supply a version. */
  expectedAssignmentVersion?: number | null;
}

export interface BusinessAdminStaffAssignmentSummary {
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

export interface BusinessAdminStaffAssignmentCountsDelta {
  previousStoreId: string | null;
  previousStoreAssignedStaffCount: number | null;
  previousBoothId: string | null;
  previousBoothAssignedStaffCount: number | null;
  storeId: string | null;
  storeAssignedStaffCount: number | null;
  boothId: string | null;
  boothAssignedStaffCount: number | null;
}

export interface AssignBusinessAdminStaffToBoothResponse {
  staff: BusinessAdminStaffView;
  assignment: BusinessAdminStaffAssignmentSummary;
  counts: BusinessAdminStaffAssignmentCountsDelta;
  /** False when the request matched the already-saved assignment (retry). */
  created: boolean;
}

/** updateBusinessAdminAgentStaff — name/contact only. */
export interface UpdateBusinessAdminAgentStaffInput {
  staffId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  /** Omit when get did not return profileVersion. */
  expectedProfileVersion?: number | null;
}

export interface UpdateBusinessAdminAgentStaffResponse {
  staff: BusinessAdminStaffView;
  /** False when request matched already-saved profile (idempotent retry). */
  created: boolean;
}

/** setBusinessAdminAgentStaffStatus — Active ↔ Inactive only. */
export type BusinessAdminAgentStaffStatusTarget =
  | typeof BA_STAFF_STATUS_ACTIVE
  | typeof BA_STAFF_STATUS_INACTIVE;

export interface SetBusinessAdminAgentStaffStatusInput {
  staffId: string;
  status: BusinessAdminAgentStaffStatusTarget;
  reason?: string | null;
  expectedProfileVersion?: number | null;
}

export interface SetBusinessAdminAgentStaffStatusResponse {
  staff: BusinessAdminStaffView;
  /** False when staff already had the requested status (retry). */
  created: boolean;
}

/**
 * resetBusinessAdminAgentStaffPasscode — never returns the passcode.
 * Reason is required by the backend.
 */
export interface ResetBusinessAdminAgentStaffPasscodeInput {
  staffId: string;
  newPasscode: string;
  reason: string;
  expectedProfileVersion?: number | null;
}

export interface ResetBusinessAdminAgentStaffPasscodeResponse {
  staffId: string;
  passcodeReset: true;
  profileVersion: number;
}
