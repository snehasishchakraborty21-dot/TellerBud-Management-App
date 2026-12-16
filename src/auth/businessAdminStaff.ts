import type {
  AssignBusinessAdminStaffToBoothResponse,
  BusinessAdminStaffAssignmentCountsDelta,
  BusinessAdminStaffAssignmentSummary,
  BusinessAdminStaffError,
  BusinessAdminStaffErrorKind,
  BusinessAdminStaffView,
  CreateBusinessAdminAgentStaffInput,
  CreateBusinessAdminAgentStaffResponse,
  GetBusinessAdminStaffResponse,
  ListBusinessAdminStaffResponse,
  ProvisionBusinessAdminAgentAuthResponse,
  ResetBusinessAdminAgentStaffPasscodeResponse,
  SetBusinessAdminAgentStaffStatusResponse,
  UpdateBusinessAdminAgentStaffResponse,
} from '../types/businessAdminStaff';
import {
  BA_AGENT_CREATE_EMAIL_PATTERN,
  BA_AGENT_CREATE_IDEMPOTENCY_KEY_PATTERN,
  BA_AGENT_CREATE_PHONE_PATTERN,
  BA_AGENT_CREATE_USERNAME_PATTERN,
  BA_AGENT_PASSCODE_DIGIT_COUNT,
  BA_AGENT_STAFF_ID_PATTERN,
  BA_STAFF_EMAIL_MAX_LENGTH,
  BA_STAFF_ID_PATTERN,
  BA_STAFF_NAME_MAX_LENGTH,
  BA_STAFF_ROLE_AGENT,
  BA_STAFF_ROLE_BUSINESS_ADMIN,
  BA_STAFF_STATUS_ACTIVE,
  BA_STAFF_STATUS_INACTIVE,
  BA_STAFF_USERNAME_MAX_LENGTH,
} from '../types/businessAdminStaff';
import { BA_BOOTH_ID_PATTERN } from '../types/businessAdminBooths';
import { BA_STORE_ID_PATTERN } from '../types/businessAdminStores';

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

/** Only accept an authoritative non-negative int — never invent 0. */
function readOptionalAssignmentVersion(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }
  return null;
}

/** Same gate for profileVersion — never invent. */
function readOptionalProfileVersion(value: unknown): number | null {
  return readOptionalAssignmentVersion(value);
}

function readNullableNonNegativeInt(value: unknown): number | null {
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }
  return null;
}

export function businessAdminStaffErrorMessage(
  kind: BusinessAdminStaffErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view the Staff Directory.';
    case 'permission':
      return 'This account is not authorised to view staff for this Business.';
    case 'not_found':
      return 'Staff member was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid staff directory request.';
    case 'failed_precondition':
      return 'Staff cannot be loaded in the current state. Refresh and try again.';
    case 'aborted':
      return 'Staff profile or booth assignment changed since this request was prepared. Refresh and try again.';
    case 'already_exists':
      return 'That Agent username or email is already registered, or this create key was used with different details.';
    case 'service_unavailable':
      return 'Staff Directory is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Staff Directory right now. Please try again.';
  }
}

export function mapBusinessAdminStaffError(
  err: unknown
): BusinessAdminStaffError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminStaffError).message === 'string'
  ) {
    return err as BusinessAdminStaffError;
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

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: businessAdminStaffErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminStaffErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminStaffErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminStaffErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminStaffErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'aborted') {
    return {
      kind: 'aborted',
      message:
        messageFromServer.trim() ||
        businessAdminStaffErrorMessage('aborted'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'already-exists') {
    return {
      kind: 'already_exists',
      message:
        messageFromServer.trim() ||
        businessAdminStaffErrorMessage('already_exists'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: businessAdminStaffErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminStaffErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

/** Privacy-minimized staff row — never keep email/phone/passcode/authUid. */
export function parseBusinessAdminStaffView(
  value: unknown
): BusinessAdminStaffView | null {
  const root = asRecord(value);
  if (!root) return null;

  const staffId = asTrimmedString(root.staffId);
  const firstName = asTrimmedString(root.firstName);
  const lastName = asTrimmedString(root.lastName);
  if (!staffId || !BA_STAFF_ID_PATTERN.test(staffId) || !firstName || !lastName) {
    return null;
  }

  const role = asTrimmedString(root.role) || BA_STAFF_ROLE_AGENT;
  const status = asTrimmedString(root.status) || 'Active';

  return {
    staffId,
    firstName,
    lastName,
    role,
    status,
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    assignmentVersion: readOptionalAssignmentVersion(root.assignmentVersion),
    profileVersion: readOptionalProfileVersion(root.profileVersion),
    email: readNullableString(root.email),
    phone: readNullableString(root.phone),
    // Only explicit true counts as provisioned — never invent.
    authProvisioned: root.authProvisioned === true,
    createdAt: readNullableString(root.createdAt),
  };
}

export function parseListBusinessAdminStaffResponse(
  data: unknown
): ListBusinessAdminStaffResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminStaff response.',
    } satisfies BusinessAdminStaffError;
  }
  const staff: BusinessAdminStaffView[] = [];
  for (const item of root.staff) {
    const mapped = parseBusinessAdminStaffView(item);
    if (mapped) staff.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { staff, nextPageToken };
}

export function parseGetBusinessAdminStaffResponse(
  data: unknown
): GetBusinessAdminStaffResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminStaff response.',
    } satisfies BusinessAdminStaffError;
  }
  const staff = parseBusinessAdminStaffView(root.staff);
  if (!staff) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminStaff response.',
    } satisfies BusinessAdminStaffError;
  }
  return { staff };
}

export function baStaffRoleLabel(role: string): string {
  if (role === BA_STAFF_ROLE_BUSINESS_ADMIN) return 'Business Admin';
  if (role === BA_STAFF_ROLE_AGENT) return 'Agent';
  return role;
}

export function baStaffDisplayName(staff: BusinessAdminStaffView): string {
  return `${staff.firstName} ${staff.lastName}`.trim();
}

/** Current assignment snapshot — IDs only when names absent. */
export function formatBaStaffAssignment(
  staff: Pick<
    BusinessAdminStaffView,
    'storeId' | 'boothId' | 'storeName' | 'boothName' | 'role'
  >
): string {
  if (staff.role === BA_STAFF_ROLE_BUSINESS_ADMIN) {
    return 'All Stores & Booths';
  }
  if (!staff.storeId && !staff.boothId) return 'Unassigned';
  const store = staff.storeName?.trim() || staff.storeId || '—';
  const booth = staff.boothName?.trim() || staff.boothId;
  if (booth) return `${store} · ${booth}`;
  return store;
}

export const LIVE_BA_STAFF_SCOPE_LABEL =
  'Staff Directory for your Business';

export const LIVE_BA_STAFF_READ_ONLY_NOTE =
  'Create Business Admin staff, role change, Unassign, Business Admin Auth provision, and deletion are not available here. Create Agent, Edit Agent profile, Activate/Deactivate, Reset Passcode, Assign / Change Booth, and Provision Agent Account for session Agents are available; Auth must be provisioned before Agent sign-in.';

export const BA_AGENT_PROVISION_EFFECT_COPY =
  'Create the Agent Auth link. The Owner-created Agent passcode is not changed. Provisioning does not grant Owner, Business Admin, or Super Admin access.';

export const BA_AGENT_DEACTIVATE_EFFECT_COPY =
  'Deactivation blocks new Agent sign-in and new offers. It does not cancel existing accepted work, assignments, or open shifts.';

export const BA_AGENT_PASSCODE_RESET_EFFECT_COPY =
  'After a successful reset the Agent must sign in again with the new passcode. The passcode is never shown again after save.';

export const BA_AGENT_PASSCODE_RESULT_UNCONFIRMED =
  'Result unconfirmed. Refresh the Agent profile before another reset — do not blindly resubmit the same passcode.';

/** Session-business Agent (canonical id) — edit/status/passcode eligibility gate. */
export function isBusinessAdminSessionAgent(
  staff: Pick<BusinessAdminStaffView, 'role' | 'staffId'>
): boolean {
  return (
    staff.role === BA_STAFF_ROLE_AGENT &&
    BA_AGENT_STAFF_ID_PATTERN.test(staff.staffId)
  );
}

/** Active Agent rows only — never BA staff or other roles. */
export function canBusinessAdminAssignAgentBooth(
  staff: Pick<BusinessAdminStaffView, 'role' | 'status' | 'staffId'>
): boolean {
  return (
    isBusinessAdminSessionAgent(staff) &&
    staff.status === BA_STAFF_STATUS_ACTIVE
  );
}

/** Edit name/contact for session Agents (Active or Inactive). */
export function canBusinessAdminEditAgentStaff(
  staff: Pick<BusinessAdminStaffView, 'role' | 'staffId'>
): boolean {
  return isBusinessAdminSessionAgent(staff);
}

/**
 * BA may only transition Active ↔ Inactive.
 * Suspended is never offered as a BA target.
 */
export function businessAdminAgentStatusAction(
  staff: Pick<BusinessAdminStaffView, 'role' | 'status' | 'staffId'>
): 'activate' | 'deactivate' | null {
  if (!isBusinessAdminSessionAgent(staff)) return null;
  if (staff.status === BA_STAFF_STATUS_ACTIVE) return 'deactivate';
  if (staff.status === BA_STAFF_STATUS_INACTIVE) return 'activate';
  return null;
}

/** Passcode reset — Active Agents only (backend failed-precondition otherwise). */
export function canBusinessAdminResetAgentPasscode(
  staff: Pick<BusinessAdminStaffView, 'role' | 'status' | 'staffId'>
): boolean {
  return (
    isBusinessAdminSessionAgent(staff) &&
    staff.status === BA_STAFF_STATUS_ACTIVE
  );
}

/**
 * Provision Agent Account — Active, unprovisioned session Agents only.
 * Never BA staff, inactive/suspended Agents, or already-provisioned rows.
 * Directory/detail rows are already scoped to the BA session business.
 */
export function canBusinessAdminProvisionAgentAuth(
  staff: Pick<
    BusinessAdminStaffView,
    'role' | 'status' | 'staffId' | 'authProvisioned'
  >
): boolean {
  return (
    isBusinessAdminSessionAgent(staff) &&
    staff.status === BA_STAFF_STATUS_ACTIVE &&
    staff.authProvisioned === false
  );
}

/**
 * provisionBusinessAdminAgentAuth receipt — never keep authUid.
 */
export function parseProvisionBusinessAdminAgentAuthResponse(
  data: unknown
): ProvisionBusinessAdminAgentAuthResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Empty Business Admin Agent Auth provision response.',
    } satisfies BusinessAdminStaffError;
  }

  const staffId = asTrimmedString(root.staffId);
  const publicAgentId = asTrimmedString(root.publicAgentId);
  const businessId = asTrimmedString(root.businessId);
  if (
    !BA_AGENT_STAFF_ID_PATTERN.test(staffId) ||
    !BA_AGENT_STAFF_ID_PATTERN.test(publicAgentId) ||
    !businessId
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Business Admin Agent Auth provision response.',
    } satisfies BusinessAdminStaffError;
  }
  if (root.authProvisioned !== true) {
    throw {
      kind: 'invalid_argument',
      message: 'Provision response did not confirm authProvisioned.',
    } satisfies BusinessAdminStaffError;
  }
  if (typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Provision response missing created flag.',
    } satisfies BusinessAdminStaffError;
  }
  const staff = parseBusinessAdminStaffView(root.staff);
  if (!staff || staff.role !== BA_STAFF_ROLE_AGENT) {
    throw {
      kind: 'invalid_argument',
      message: 'Provision response staff payload was malformed.',
    } satisfies BusinessAdminStaffError;
  }

  return {
    staffId,
    publicAgentId,
    businessId,
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
    authProvisioned: true,
    created: root.created,
    staff: { ...staff, authProvisioned: true },
  };
}

export function isValidBaAgentFourDigitPasscode(value: string): boolean {
  return new RegExp(`^\\d{${BA_AGENT_PASSCODE_DIGIT_COUNT}}$`).test(value);
}

export function normalizeBaAgentEditPhone(
  raw: string
): { ok: true; phone: string | null } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, phone: null };
  if (!BA_AGENT_CREATE_PHONE_PATTERN.test(trimmed)) {
    return {
      ok: false,
      message: 'Phone must be blank or +260 followed by exactly 9 digits.',
    };
  }
  return { ok: true, phone: trimmed };
}

export function normalizeBaAgentEditEmail(
  raw: string
): { ok: true; email: string } | { ok: false; message: string } {
  const email = raw.trim().toLowerCase();
  if (
    !email ||
    !BA_AGENT_CREATE_EMAIL_PATTERN.test(email) ||
    email.length > BA_STAFF_EMAIL_MAX_LENGTH
  ) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  return { ok: true, email };
}

export function parseUpdateBusinessAdminAgentStaffResponse(
  data: unknown
): UpdateBusinessAdminAgentStaffResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessAdminAgentStaff response.',
    } satisfies BusinessAdminStaffError;
  }
  const staff = parseBusinessAdminStaffView(root.staff);
  if (!staff || !isBusinessAdminSessionAgent(staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid updateBusinessAdminAgentStaff response.',
    } satisfies BusinessAdminStaffError;
  }
  return { staff, created: root.created };
}

export function parseSetBusinessAdminAgentStaffStatusResponse(
  data: unknown
): SetBusinessAdminAgentStaffStatusResponse {
  const root = asRecord(data);
  if (!root || typeof root.created !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAdminAgentStaffStatus response.',
    } satisfies BusinessAdminStaffError;
  }
  const staff = parseBusinessAdminStaffView(root.staff);
  if (!staff || !isBusinessAdminSessionAgent(staff)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAdminAgentStaffStatus response.',
    } satisfies BusinessAdminStaffError;
  }
  const status = asTrimmedString(staff.status);
  if (
    status !== BA_STAFF_STATUS_ACTIVE &&
    status !== BA_STAFF_STATUS_INACTIVE
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid setBusinessAdminAgentStaffStatus response.',
    } satisfies BusinessAdminStaffError;
  }
  return { staff, created: root.created };
}

export function parseResetBusinessAdminAgentStaffPasscodeResponse(
  data: unknown
): ResetBusinessAdminAgentStaffPasscodeResponse {
  const root = asRecord(data);
  if (!root || root.passcodeReset !== true) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAdminAgentStaffPasscode response.',
    } satisfies BusinessAdminStaffError;
  }
  const staffId = asTrimmedString(root.staffId);
  if (!staffId || !BA_AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAdminAgentStaffPasscode response.',
    } satisfies BusinessAdminStaffError;
  }
  const profileVersion = readOptionalProfileVersion(root.profileVersion);
  if (profileVersion === null) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid resetBusinessAdminAgentStaffPasscode response.',
    } satisfies BusinessAdminStaffError;
  }
  return { staffId, passcodeReset: true, profileVersion };
}

export function parseBusinessAdminStaffAssignmentSummary(
  value: unknown
): BusinessAdminStaffAssignmentSummary | null {
  const root = asRecord(value);
  if (!root) return null;
  const staffId = asTrimmedString(root.staffId);
  if (!staffId || !BA_AGENT_STAFF_ID_PATTERN.test(staffId)) return null;
  const assignmentVersion = readOptionalAssignmentVersion(
    root.assignmentVersion
  );
  if (assignmentVersion === null) return null;
  return {
    assignmentId: readNullableString(root.assignmentId),
    staffId,
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    isActive: root.isActive === true,
    reason: readNullableString(root.reason),
    effectiveFrom: readNullableString(root.effectiveFrom),
    assignmentVersion,
  };
}

export function parseBusinessAdminStaffAssignmentCountsDelta(
  value: unknown
): BusinessAdminStaffAssignmentCountsDelta | null {
  const root = asRecord(value);
  if (!root) return null;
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

/**
 * Privacy-minimized assign response. Drops email/phone/passcode/authUid.
 * Prefer assignment placement names over staff row IDs alone.
 */
export function parseAssignBusinessAdminStaffToBoothResponse(
  data: unknown
): AssignBusinessAdminStaffToBoothResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty staff assignment response.',
    } satisfies BusinessAdminStaffError;
  }
  const staff = parseBusinessAdminStaffView(root.staff);
  if (!staff) {
    throw {
      kind: 'service_unavailable',
      message: 'Staff assignment response staff payload was malformed.',
    } satisfies BusinessAdminStaffError;
  }
  const assignment = parseBusinessAdminStaffAssignmentSummary(root.assignment);
  if (!assignment) {
    throw {
      kind: 'service_unavailable',
      message: 'Staff assignment summary was malformed.',
    } satisfies BusinessAdminStaffError;
  }
  const counts = parseBusinessAdminStaffAssignmentCountsDelta(root.counts);
  if (!counts) {
    throw {
      kind: 'service_unavailable',
      message: 'Assignment counts payload was malformed.',
    } satisfies BusinessAdminStaffError;
  }

  // Prefer assignment placement for the saved booth view shown after success.
  const merged: BusinessAdminStaffView = {
    ...staff,
    storeId: assignment.storeId ?? staff.storeId,
    boothId: assignment.boothId ?? staff.boothId,
    storeName: assignment.storeName ?? staff.storeName,
    boothName: assignment.boothName ?? staff.boothName,
    assignmentVersion: assignment.assignmentVersion,
  };

  return {
    staff: merged,
    assignment,
    counts,
    created: root.created === true,
  };
}

export function formatBaAssignmentPlacement(
  assignment: Pick<
    BusinessAdminStaffAssignmentSummary,
    'storeId' | 'boothId' | 'storeName' | 'boothName'
  >
): string {
  if (!assignment.storeId && !assignment.boothId) return 'Unassigned';
  const store = assignment.storeName?.trim() || assignment.storeId || '—';
  const booth = assignment.boothName?.trim() || assignment.boothId;
  if (booth) return `${store} · ${booth}`;
  return store;
}

export function isValidBaAssignStoreId(storeId: string): boolean {
  return BA_STORE_ID_PATTERN.test(storeId.trim());
}

export function isValidBaAssignBoothId(boothId: string): boolean {
  return BA_BOOTH_ID_PATTERN.test(boothId.trim());
}

/** Opaque create intent key — never derived from PII or passcode. */
export function generateBusinessAdminAgentCreateIdempotencyKey(): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
  return `baagt_${uuid}`.slice(0, 128);
}

/**
 * Stable client fingerprint of create-intent fields (excludes idempotencyKey).
 * Used to detect form changes that must not reuse the same key.
 */
export function businessAdminAgentCreateIntentFingerprint(input: {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone: string;
  passcode: string;
}): string {
  return [
    input.firstName.trim().replace(/\s+/g, ' '),
    input.lastName.trim().replace(/\s+/g, ' '),
    input.username.trim().toLowerCase(),
    input.email.trim().toLowerCase(),
    input.phone.trim(),
    input.passcode,
  ].join('\u001f');
}

export function normalizeOptionalBaAgentPhone(
  value: string
): { ok: true; phone: string | null } | { ok: false; message: string } {
  let digits = value.trim().replace(/[\s\-()]/g, '');
  if (digits === '') return { ok: true, phone: null };
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
  if (/^0\d{9}$/.test(digits)) digits = `+260${digits.slice(1)}`;
  else if (/^260\d{9}$/.test(digits)) digits = `+${digits}`;
  if (!BA_AGENT_CREATE_PHONE_PATTERN.test(digits)) {
    return {
      ok: false,
      message:
        'phone must be a Zambian number in +260XXXXXXXXX format when provided.',
    };
  }
  return { ok: true, phone: digits };
}

/**
 * Client-side validation matching createBusinessAdminAgentStaff rules.
 * Passcode is not trimmed. Returns null when valid.
 */
export function validateCreateBusinessAdminAgentStaffForm(input: {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  phone: string;
  passcode: string;
  confirmPasscode: string;
}): string | null {
  const firstName = input.firstName.trim().replace(/\s+/g, ' ');
  const lastName = input.lastName.trim().replace(/\s+/g, ' ');
  if (!firstName) return 'firstName is required.';
  if (firstName.length > BA_STAFF_NAME_MAX_LENGTH) return 'firstName is too long.';
  if (!lastName) return 'lastName is required.';
  if (lastName.length > BA_STAFF_NAME_MAX_LENGTH) return 'lastName is too long.';

  const usernameRaw = input.username.trim();
  if (usernameRaw) {
    const username = usernameRaw.toLowerCase();
    if (!BA_AGENT_CREATE_USERNAME_PATTERN.test(username)) {
      return 'username must be 2–80 lowercase letters, digits, dots, underscores, or hyphens.';
    }
    if (username.length > BA_STAFF_USERNAME_MAX_LENGTH) {
      return 'username is too long.';
    }
  }

  const email = input.email.trim().toLowerCase();
  if (!email) return 'email is required.';
  if (
    !BA_AGENT_CREATE_EMAIL_PATTERN.test(email) ||
    email.length > BA_STAFF_EMAIL_MAX_LENGTH
  ) {
    return 'email must be a valid email address.';
  }

  const phoneResult = normalizeOptionalBaAgentPhone(input.phone);
  if (phoneResult.ok === false) return phoneResult.message;

  if (typeof input.passcode !== 'string' || input.passcode === '') {
    return 'Passcode is required.';
  }
  if (
    !new RegExp(`^\\d{${BA_AGENT_PASSCODE_DIGIT_COUNT}}$`).test(input.passcode)
  ) {
    return `Agent passcode must be exactly ${BA_AGENT_PASSCODE_DIGIT_COUNT} digits.`;
  }
  if (input.passcode !== input.confirmPasscode) {
    return 'Passcode confirmation does not match.';
  }
  return null;
}

export function parseCreateBusinessAdminAgentStaffResponse(
  data: unknown
): CreateBusinessAdminAgentStaffResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty create Agent response.',
    } satisfies BusinessAdminStaffError;
  }
  const staff = parseBusinessAdminStaffView(root.staff);
  if (!staff || !BA_AGENT_STAFF_ID_PATTERN.test(staff.staffId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Create Agent response staff payload was malformed.',
    } satisfies BusinessAdminStaffError;
  }
  if (staff.role !== BA_STAFF_ROLE_AGENT) {
    throw {
      kind: 'service_unavailable',
      message: 'Create Agent response did not return an Agent staff row.',
    } satisfies BusinessAdminStaffError;
  }
  // Never surface passcode / email / phone from create response in the view.
  return {
    staff,
    created: root.created === true,
  };
}

export function assertValidBaAgentCreateIdempotencyKey(key: string): string {
  const trimmed = key.trim();
  if (!BA_AGENT_CREATE_IDEMPOTENCY_KEY_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'idempotencyKey must be 8-128 URL-safe characters.',
    } satisfies BusinessAdminStaffError;
  }
  return trimmed;
}

/** Build callable payload — Agent-only fields; no role/businessId/status. */
export function buildCreateBusinessAdminAgentStaffPayload(
  input: CreateBusinessAdminAgentStaffInput
): Record<string, unknown> {
  const firstName = input.firstName.trim().replace(/\s+/g, ' ');
  const lastName = input.lastName.trim().replace(/\s+/g, ' ');
  const email = input.email.trim().toLowerCase();
  const passcode = input.passcode;
  const idempotencyKey = assertValidBaAgentCreateIdempotencyKey(
    input.idempotencyKey
  );

  if (!firstName || !lastName || !email || !passcode) {
    throw {
      kind: 'invalid_argument',
      message: 'firstName, lastName, email, and passcode are required.',
    } satisfies BusinessAdminStaffError;
  }

  const payload: Record<string, unknown> = {
    firstName,
    lastName,
    email,
    passcode,
    idempotencyKey,
  };

  if (input.username?.trim()) {
    payload.username = input.username.trim().toLowerCase();
  }

  if (input.phone !== undefined && input.phone !== null) {
    const phoneResult = normalizeOptionalBaAgentPhone(input.phone);
    if (phoneResult.ok === false) {
      throw {
        kind: 'invalid_argument',
        message: phoneResult.message,
      } satisfies BusinessAdminStaffError;
    }
    if (phoneResult.phone) payload.phone = phoneResult.phone;
  }

  return payload;
}
