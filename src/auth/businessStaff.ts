import type {
  BusinessStaffError,
  BusinessStaffErrorKind,
  BusinessStaffListItem,
  CreateBusinessStaffResponse,
  ListBusinessStaffResponse,
  MutateStaffAssignmentResponse,
  ProvisionBusinessAdminAuthResponse,
  ProvisionBusinessAgentAuthResponse,
  ResetBusinessAdminStaffPasscodeResponse,
  ResetBusinessAgentStaffPasscodeResponse,
  SetBusinessAdminStaffStatusResponse,
  SetBusinessAgentStaffStatusResponse,
  StaffAssignmentCountsDelta,
  StaffAssignmentSummary,
  UpdateBusinessAdminStaffResponse,
  UpdateBusinessAgentStaffResponse,
} from '../types/businessStaff';
import {
  AGENT_PASSCODE_DIGIT_COUNT,
  AGENT_STAFF_ID_PATTERN,
  BUSINESS_ADMIN_STAFF_ID_PATTERN,
  BUSINESS_AGENT_EMAIL_PATTERN,
  BUSINESS_AGENT_PHONE_PATTERN,
  BUSINESS_STAFF_EMAIL_MAX_LENGTH,
  BUSINESS_STAFF_ID_PATTERN,
  MAX_BUSINESS_ADMIN_PASSCODE_DIGITS,
  MIN_BUSINESS_ADMIN_PASSCODE_DIGITS,
} from '../types/businessStaff';
import { BUSINESS_BOOTH_ID_PATTERN } from '../types/businessBooths';
import { BUSINESS_STORE_ID_PATTERN } from '../types/businessStores';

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

export function businessStaffErrorMessage(
  kind: BusinessStaffErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to manage staff.';
    case 'permission':
      return 'This account is not authorised to manage staff.';
    case 'not_found':
      return 'Staff or business was not found.';
    case 'already_exists':
      return 'A staff member with this username or email already exists.';
    case 'failed_precondition':
      return 'Staff cannot be updated in the current business state.';
    case 'invalid_argument':
      return 'Invalid staff request.';
    case 'aborted':
      return 'Staff profile or booth assignment changed since this request was prepared. Refresh and review before trying again.';
    case 'service_unavailable':
      return 'Staff directory is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update staff right now. Please try again.';
  }
}

/** Only accept an authoritative non-negative int — never invent for profileVersion. */
function readOptionalProfileVersion(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }
  return null;
}

function readNonNegativeInt(value: unknown, fallback = 0): number {
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }
  return fallback;
}

function readNullableNonNegativeInt(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }
  return null;
}

/** Client-side passcode check before calling create (role-specific). */
export function validateStaffPasscodeForRole(
  role: 'agent' | 'business_admin',
  passcode: string
): string | null {
  // Do not trim — leading zeros must survive.
  if (typeof passcode !== 'string' || passcode === '') {
    return 'Passcode is required.';
  }
  if (role === 'agent') {
    if (!new RegExp(`^\\d{${AGENT_PASSCODE_DIGIT_COUNT}}$`).test(passcode)) {
      return `Agent passcode must be exactly ${AGENT_PASSCODE_DIGIT_COUNT} digits.`;
    }
    return null;
  }
  if (
    !new RegExp(
      `^\\d{${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS},${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}}$`
    ).test(passcode)
  ) {
    return `Business Admin passcode must be ${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS}–${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS} digits.`;
  }
  return null;
}

export function parseBusinessStaffListItem(
  value: unknown
): BusinessStaffListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Staff payload was malformed.',
    } satisfies BusinessStaffError;
  }

  const staffId = asTrimmedString(root.staffId);
  const firstName = asTrimmedString(root.firstName);
  const lastName = asTrimmedString(root.lastName);
  const username = asTrimmedString(root.username);
  const email = asTrimmedString(root.email).toLowerCase();
  if (
    !staffId ||
    !BUSINESS_STAFF_ID_PATTERN.test(staffId) ||
    !firstName ||
    !lastName ||
    !username ||
    !email
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Staff response was missing required identity fields.',
    } satisfies BusinessStaffError;
  }

  const role = asTrimmedString(root.role);
  // Do not default a missing role to agent. Callers render that fallback as Agent.
  if (role !== 'agent' && role !== 'business_admin') {
    throw {
      kind: 'service_unavailable',
      message: 'Staff response had a missing or unknown role.',
    } satisfies BusinessStaffError;
  }
  const status = asTrimmedString(root.status) || 'Active';
  const passcodeSet =
    typeof root.passcodeSet === 'boolean'
      ? root.passcodeSet
      : String(root.passcodeSet).toLowerCase() === 'true';
  const authProvisioned =
    typeof root.authProvisioned === 'boolean'
      ? root.authProvisioned
      : String(root.authProvisioned).toLowerCase() === 'true';

  return {
    staffId,
    firstName,
    lastName,
    username,
    email,
    phone: readNullableString(root.phone),
    role,
    status,
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
    assignmentVersion: readNonNegativeInt(root.assignmentVersion, 0),
    profileVersion: readOptionalProfileVersion(root.profileVersion),
    passcodeSet,
    authProvisioned,
    createdAt: readNullableString(root.createdAt),
  };
}

export function parseProvisionBusinessAgentAuthResponse(
  data: unknown
): ProvisionBusinessAgentAuthResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Agent Auth provision response.',
    } satisfies BusinessStaffError;
  }

  const staff = parseBusinessStaffListItem(root.staff);
  const staffId = asTrimmedString(root.staffId) || staff.staffId;
  const publicAgentId =
    asTrimmedString(root.publicAgentId) || staffId;
  if (
    !AGENT_STAFF_ID_PATTERN.test(staffId) ||
    !AGENT_STAFF_ID_PATTERN.test(publicAgentId)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Provision response was missing a canonical Agent ID.',
    } satisfies BusinessStaffError;
  }

  // authUid is parsed for completeness but callers must not display it.
  const authUid = asTrimmedString(root.authUid);
  if (!authUid) {
    throw {
      kind: 'service_unavailable',
      message: 'Provision response was incomplete.',
    } satisfies BusinessStaffError;
  }

  return {
    staffId,
    authUid,
    publicAgentId,
    businessId: asTrimmedString(root.businessId),
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
    authProvisioned: true,
    created: root.created === true,
    staff: {
      ...staff,
      authProvisioned: true,
    },
  };
}

export function parseProvisionBusinessAdminAuthResponse(
  data: unknown
): ProvisionBusinessAdminAuthResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Business Admin Auth provision response.',
    } satisfies BusinessStaffError;
  }

  const staff = parseBusinessStaffListItem(root.staff);
  const staffId = asTrimmedString(root.staffId) || staff.staffId;
  const publicBusinessAdminId =
    asTrimmedString(root.publicBusinessAdminId) || staffId;
  if (
    !BUSINESS_ADMIN_STAFF_ID_PATTERN.test(staffId) ||
    !BUSINESS_ADMIN_STAFF_ID_PATTERN.test(publicBusinessAdminId)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Provision response was missing a canonical Business Admin ID.',
    } satisfies BusinessStaffError;
  }

  // authUid is parsed for completeness but callers must not display it.
  const authUid = asTrimmedString(root.authUid);
  if (!authUid) {
    throw {
      kind: 'service_unavailable',
      message: 'Provision response was incomplete.',
    } satisfies BusinessStaffError;
  }

  return {
    staffId,
    authUid,
    publicBusinessAdminId,
    businessId: asTrimmedString(root.businessId),
    authProvisioned: true,
    created: root.created === true,
    staff: {
      ...staff,
      authProvisioned: true,
    },
  };
}

/** Prefer server text; clarify passcode vs account-link conflicts. */
export function mapProvisionBusinessAdminAuthError(
  err: unknown
): BusinessStaffError {
  const mapped = mapBusinessStaffError(err);
  const lower = mapped.message.toLowerCase();
  if (
    mapped.kind === 'failed_precondition' &&
    (lower.includes('passcode') || lower.includes('digit'))
  ) {
    return {
      ...mapped,
      message:
        mapped.message ||
        'Business Admin passcode is not set. Save a passcode before provisioning Auth.',
    };
  }
  if (
    mapped.kind === 'failed_precondition' &&
    (lower.includes('active') || lower.includes('status'))
  ) {
    return {
      ...mapped,
      message:
        mapped.message ||
        'Only Active Business Admin staff can be provisioned.',
    };
  }
  if (
    mapped.kind === 'already_exists' &&
    (lower.includes('conflict') ||
      lower.includes('auth') ||
      lower.includes('identity'))
  ) {
    return {
      ...mapped,
      message:
        mapped.message ||
        'This Business Admin Auth identity conflicts with another account.',
    };
  }
  if (mapped.kind === 'already_exists' && !lower.includes('username')) {
    return {
      ...mapped,
      message:
        'This Business Admin Auth identity conflicts with another account.',
    };
  }
  return mapped;
}

/** Prefer server text; clarify passcode vs account-link conflicts. */
export function mapProvisionAgentAuthError(err: unknown): BusinessStaffError {
  const mapped = mapBusinessStaffError(err);
  const lower = mapped.message.toLowerCase();
  if (
    mapped.kind === 'failed_precondition' &&
    (lower.includes('passcode') || lower.includes('four-digit'))
  ) {
    return {
      ...mapped,
      message:
        mapped.message ||
        'Agent passcode is not set. Save a four-digit passcode before provisioning Auth.',
    };
  }
  if (
    mapped.kind === 'already_exists' &&
    (lower.includes('conflict') ||
      lower.includes('auth') ||
      lower.includes('identity'))
  ) {
    return {
      ...mapped,
      message:
        mapped.message ||
        'This Agent Auth identity conflicts with another account.',
    };
  }
  if (mapped.kind === 'already_exists' && !lower.includes('username')) {
    return {
      ...mapped,
      message:
        'This Agent Auth identity conflicts with another account.',
    };
  }
  return mapped;
}

function parseStaffAssignmentSummary(
  value: unknown
): StaffAssignmentSummary {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment summary was malformed.',
    } satisfies BusinessStaffError;
  }
  const staffId = asTrimmedString(root.staffId);
  if (!staffId || !BUSINESS_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment summary was missing staffId.',
    } satisfies BusinessStaffError;
  }
  const storeIdRaw = readNullableString(root.storeId);
  const boothIdRaw = readNullableString(root.boothId);
  return {
    assignmentId: readNullableString(root.assignmentId),
    staffId,
    storeId:
      storeIdRaw && BUSINESS_STORE_ID_PATTERN.test(storeIdRaw)
        ? storeIdRaw
        : null,
    boothId:
      boothIdRaw && BUSINESS_BOOTH_ID_PATTERN.test(boothIdRaw)
        ? boothIdRaw
        : null,
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    isActive: root.isActive === true,
    reason: readNullableString(root.reason),
    effectiveFrom: readNullableString(root.effectiveFrom),
    assignmentVersion: readNonNegativeInt(root.assignmentVersion, 0),
  };
}

function parseStaffAssignmentCountsDelta(
  value: unknown
): StaffAssignmentCountsDelta {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment counts payload was malformed.',
    } satisfies BusinessStaffError;
  }
  return {
    previousStoreId: readNullableString(root.previousStoreId),
    previousStoreAssignedStaffCount: readNullableNonNegativeInt(
      root.previousStoreAssignedStaffCount
    ),
    previousBoothId: readNullableString(root.previousBoothId),
    previousBoothAssignedStaffCount: readNullableNonNegativeInt(
      root.previousBoothAssignedStaffCount
    ),
    storeId: readNullableString(root.storeId),
    storeAssignedStaffCount: readNullableNonNegativeInt(
      root.storeAssignedStaffCount
    ),
    boothId: readNullableString(root.boothId),
    boothAssignedStaffCount: readNullableNonNegativeInt(
      root.boothAssignedStaffCount
    ),
  };
}

export function parseMutateStaffAssignmentResponse(
  data: unknown
): MutateStaffAssignmentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty staff assignment response.',
    } satisfies BusinessStaffError;
  }
  return {
    staff: parseBusinessStaffListItem(root.staff),
    assignment: parseStaffAssignmentSummary(root.assignment),
    counts: parseStaffAssignmentCountsDelta(root.counts),
    created: root.created === true,
  };
}

export function parseListBusinessStaffResponse(
  data: unknown
): ListBusinessStaffResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.staff)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid staff list response.',
    } satisfies BusinessStaffError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  return {
    staff: root.staff.map((item) => parseBusinessStaffListItem(item)),
    nextPageToken,
  };
}

export function parseCreateBusinessStaffResponse(
  data: unknown
): CreateBusinessStaffResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty create staff response.',
    } satisfies BusinessStaffError;
  }
  return { staff: parseBusinessStaffListItem(root.staff) };
}

export function mapBusinessStaffError(err: unknown): BusinessStaffError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessStaffError).message === 'string'
  ) {
    return err as BusinessStaffError;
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

  const kindMap: Record<string, BusinessStaffErrorKind> = {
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
      businessStaffErrorMessage(kind === 'unknown' ? 'unknown' : kind),
  };
}

export const OWNER_AGENT_DEACTIVATE_EFFECT_COPY =
  'Deactivation blocks new Agent sign-in and new offers. It does not cancel existing accepted work, assignments, or open shifts.';

export const OWNER_AGENT_PASSCODE_RESET_EFFECT_COPY =
  'After a successful reset the Agent must sign in again with the new passcode. Existing Agent sessions are revoked. The passcode is never shown again after save.';

export const OWNER_AGENT_PASSCODE_RESULT_UNCONFIRMED =
  'Result unconfirmed. Refresh the Agent profile before another reset — do not blindly resubmit the same passcode.';

export function isOwnerSessionAgent(
  staff: Pick<BusinessStaffListItem, 'role' | 'staffId'> | { role: string; id: string }
): boolean {
  const staffId = 'staffId' in staff ? staff.staffId : staff.id;
  return staff.role === 'agent' && AGENT_STAFF_ID_PATTERN.test(staffId);
}

export function canOwnerEditAgentStaff(
  staff: Pick<BusinessStaffListItem, 'role' | 'staffId'> | { role: string; id: string }
): boolean {
  return isOwnerSessionAgent(staff);
}

export function ownerAgentStatusAction(
  staff:
    | Pick<BusinessStaffListItem, 'role' | 'status' | 'staffId'>
    | { role: string; status: string; id: string }
): 'activate' | 'deactivate' | null {
  if (!isOwnerSessionAgent(staff)) return null;
  if (staff.status === 'Active') return 'deactivate';
  if (staff.status === 'Inactive') return 'activate';
  return null;
}

export function canOwnerResetAgentPasscode(
  staff:
    | Pick<BusinessStaffListItem, 'role' | 'status' | 'staffId'>
    | { role: string; status: string; id: string }
): boolean {
  return isOwnerSessionAgent(staff) && staff.status === 'Active';
}

export function isValidOwnerAgentFourDigitPasscode(value: string): boolean {
  return new RegExp(`^\\d{${AGENT_PASSCODE_DIGIT_COUNT}}$`).test(value);
}

export function normalizeOwnerAgentEditPhone(
  raw: string
): { ok: true; phone: string | null } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, phone: null };
  if (!BUSINESS_AGENT_PHONE_PATTERN.test(trimmed)) {
    return {
      ok: false,
      message: 'Phone must be blank or +260 followed by exactly 9 digits.',
    };
  }
  return { ok: true, phone: trimmed };
}

export function normalizeOwnerAgentEditEmail(
  raw: string
): { ok: true; email: string } | { ok: false; message: string } {
  const email = raw.trim().toLowerCase();
  if (
    !email ||
    !BUSINESS_AGENT_EMAIL_PATTERN.test(email) ||
    email.length > BUSINESS_STAFF_EMAIL_MAX_LENGTH
  ) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  return { ok: true, email };
}

export function parseUpdateBusinessAgentStaffResponse(
  data: unknown
): UpdateBusinessAgentStaffResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessAgentStaff response.',
    } satisfies BusinessStaffError;
  }
  const staff = parseBusinessStaffListItem(root.staff);
  if (!isOwnerSessionAgent(staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessAgentStaff response.',
    } satisfies BusinessStaffError;
  }
  return { staff, created: root.created };
}

export function parseSetBusinessAgentStaffStatusResponse(
  data: unknown
): SetBusinessAgentStaffStatusResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAgentStaffStatus response.',
    } satisfies BusinessStaffError;
  }
  const staff = parseBusinessStaffListItem(root.staff);
  if (!isOwnerSessionAgent(staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAgentStaffStatus response.',
    } satisfies BusinessStaffError;
  }
  if (staff.status !== 'Active' && staff.status !== 'Inactive') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAgentStaffStatus response.',
    } satisfies BusinessStaffError;
  }
  return { staff, created: root.created };
}

export function parseResetBusinessAgentStaffPasscodeResponse(
  data: unknown
): ResetBusinessAgentStaffPasscodeResponse {
  const root = asRecord(data);
  if (!root || root.passcodeReset !== true) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAgentStaffPasscode response.',
    } satisfies BusinessStaffError;
  }
  const staffId = asTrimmedString(root.staffId);
  if (!staffId || !AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAgentStaffPasscode response.',
    } satisfies BusinessStaffError;
  }
  const profileVersion = readOptionalProfileVersion(root.profileVersion);
  if (profileVersion === null) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAgentStaffPasscode response.',
    } satisfies BusinessStaffError;
  }
  return { staffId, passcodeReset: true, profileVersion };
}

export const OWNER_BUSINESS_ADMIN_DEACTIVATE_EFFECT_COPY =
  'Deactivation blocks Business Admin sign-in and ends current Business Admin sessions for this user. It does not delete the staff record or change role.';

export const OWNER_BUSINESS_ADMIN_PASSCODE_RESET_EFFECT_COPY =
  'After a successful reset, Business Admin sessions are revoked. The user must sign in with the new passcode. The passcode is never shown again after save.';

export const OWNER_BUSINESS_ADMIN_PASSCODE_RESULT_UNCONFIRMED =
  'Result unconfirmed. Refresh the Business Admin profile before another reset — do not blindly resubmit the same passcode.';

export function isOwnerSessionBusinessAdmin(
  staff: Pick<BusinessStaffListItem, 'role' | 'staffId'> | { role: string; id: string }
): boolean {
  const staffId = 'staffId' in staff ? staff.staffId : staff.id;
  return (
    staff.role === 'business_admin' &&
    BUSINESS_ADMIN_STAFF_ID_PATTERN.test(staffId)
  );
}

export function canOwnerEditBusinessAdminStaff(
  staff: Pick<BusinessStaffListItem, 'role' | 'staffId'> | { role: string; id: string }
): boolean {
  return isOwnerSessionBusinessAdmin(staff);
}

export function ownerBusinessAdminStatusAction(
  staff:
    | Pick<BusinessStaffListItem, 'role' | 'status' | 'staffId'>
    | { role: string; status: string; id: string }
): 'activate' | 'deactivate' | null {
  if (!isOwnerSessionBusinessAdmin(staff)) return null;
  if (staff.status === 'Active') return 'deactivate';
  if (staff.status === 'Inactive') return 'activate';
  return null;
}

export function canOwnerResetBusinessAdminPasscode(
  staff:
    | Pick<BusinessStaffListItem, 'role' | 'status' | 'staffId'>
    | { role: string; status: string; id: string }
): boolean {
  return isOwnerSessionBusinessAdmin(staff) && staff.status === 'Active';
}

/** BA passcode only — never reuse Agent 4-digit rules here. */
export function isValidOwnerBusinessAdminPasscode(value: string): boolean {
  return new RegExp(
    `^\\d{${MIN_BUSINESS_ADMIN_PASSCODE_DIGITS},${MAX_BUSINESS_ADMIN_PASSCODE_DIGITS}}$`
  ).test(value);
}

export function normalizeOwnerBusinessAdminEditPhone(
  raw: string
): { ok: true; phone: string | null } | { ok: false; message: string } {
  return normalizeOwnerAgentEditPhone(raw);
}

export function normalizeOwnerBusinessAdminEditEmail(
  raw: string
): { ok: true; email: string } | { ok: false; message: string } {
  return normalizeOwnerAgentEditEmail(raw);
}

export function parseUpdateBusinessAdminStaffResponse(
  data: unknown
): UpdateBusinessAdminStaffResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessAdminStaff response.',
    } satisfies BusinessStaffError;
  }
  const staff = parseBusinessStaffListItem(root.staff);
  if (!isOwnerSessionBusinessAdmin(staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessAdminStaff response.',
    } satisfies BusinessStaffError;
  }
  return { staff, created: root.created };
}

export function parseSetBusinessAdminStaffStatusResponse(
  data: unknown
): SetBusinessAdminStaffStatusResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAdminStaffStatus response.',
    } satisfies BusinessStaffError;
  }
  const staff = parseBusinessStaffListItem(root.staff);
  if (!isOwnerSessionBusinessAdmin(staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAdminStaffStatus response.',
    } satisfies BusinessStaffError;
  }
  if (staff.status !== 'Active' && staff.status !== 'Inactive') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAdminStaffStatus response.',
    } satisfies BusinessStaffError;
  }
  return { staff, created: root.created };
}

export function parseResetBusinessAdminStaffPasscodeResponse(
  data: unknown
): ResetBusinessAdminStaffPasscodeResponse {
  const root = asRecord(data);
  if (!root || root.passcodeReset !== true) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAdminStaffPasscode response.',
    } satisfies BusinessStaffError;
  }
  const staffId = asTrimmedString(root.staffId);
  if (!staffId || !BUSINESS_ADMIN_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAdminStaffPasscode response.',
    } satisfies BusinessStaffError;
  }
  const profileVersion = readOptionalProfileVersion(root.profileVersion);
  if (profileVersion === null) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAdminStaffPasscode response.',
    } satisfies BusinessStaffError;
  }
  return { staffId, passcodeReset: true, profileVersion };
}
