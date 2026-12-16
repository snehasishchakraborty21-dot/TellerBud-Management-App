import { httpsCallable } from 'firebase/functions';
import { normalizeBusinessAdminLoginPhone } from '../auth/businessAdminAuth';
import {
  mapBusinessStaffError,
  mapProvisionAgentAuthError,
  mapProvisionBusinessAdminAuthError,
  parseCreateBusinessStaffResponse,
  parseListBusinessStaffResponse,
  parseMutateStaffAssignmentResponse,
  parseProvisionBusinessAdminAuthResponse,
  parseProvisionBusinessAgentAuthResponse,
} from '../auth/businessStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AssignBusinessStaffToBoothInput,
  BusinessStaffError,
  BusinessStaffListItem,
  CreateBusinessStaffInput,
  CreateBusinessStaffResponse,
  ListBusinessStaffResponse,
  MutateStaffAssignmentResponse,
  ProvisionBusinessAdminAuthInput,
  ProvisionBusinessAdminAuthResponse,
  ProvisionBusinessAgentAuthInput,
  ProvisionBusinessAgentAuthResponse,
  UnassignBusinessStaffFromBoothInput,
} from '../types/businessStaff';
import {
  AGENT_STAFF_ID_PATTERN,
  BUSINESS_ADMIN_STAFF_ID_PATTERN,
  BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE,
  BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE,
  BUSINESS_STAFF_ID_PATTERN,
  DEFAULT_BUSINESS_STAFF_PAGE_SIZE,
  MAX_BUSINESS_STAFF_ASSIGNMENT_PAGES,
  MAX_BUSINESS_STAFF_PAGE_SIZE,
} from '../types/businessStaff';
import { BUSINESS_BOOTH_ID_PATTERN } from '../types/businessBooths';
import { BUSINESS_STORE_ID_PATTERN } from '../types/businessStores';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Staff require a live Business Owner session.',
    } satisfies BusinessStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Owner to manage staff.',
      code: 'unauthenticated',
    } satisfies BusinessStaffError;
  }
}

/** Business Owner: one page of `listBusinessStaff`. */
export async function listBusinessStaffPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
  role?: 'business_admin' | 'agent' | null;
  status?: 'Active' | 'Inactive' | 'Suspended' | null;
}): Promise<ListBusinessStaffResponse> {
  try {
    await assertSignedInOwnerSession();
    const pageSize = Math.min(
      Math.max(input?.pageSize ?? DEFAULT_BUSINESS_STAFF_PAGE_SIZE, 1),
      MAX_BUSINESS_STAFF_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    if (input?.role) payload.role = input.role;
    if (input?.status) payload.status = input.status;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessStaff'
    );
    const result = await callable(payload);
    return parseListBusinessStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Follows nextPageToken so client search/filters cover Staff beyond page 1.
 */
export async function listAllBusinessStaff(input?: {
  pageSize?: number;
  role?: 'business_admin' | 'agent' | null;
  status?: 'Active' | 'Inactive' | 'Suspended' | null;
}): Promise<BusinessStaffListItem[]> {
  const staff: BusinessStaffListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessStaffPage({
      pageSize: input?.pageSize ?? MAX_BUSINESS_STAFF_PAGE_SIZE,
      pageToken,
      role: input?.role ?? null,
      status: input?.status ?? null,
    });
    staff.push(...page.staff);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return staff;
}

/**
 * Live Owner Staff Assignments directory.
 * Uses listBusinessStaffPage at page size 50 and follows nextPageToken until
 * it is null. Stops with an error on a repeated token or after
 * MAX_BUSINESS_STAFF_ASSIGNMENT_PAGES. Does not return a partial list.
 */
export async function listBusinessStaffAssignmentDirectory(): Promise<
  BusinessStaffListItem[]
> {
  const staff: BusinessStaffListItem[] = [];
  const seenTokens = new Set<string>();
  let pageToken: string | null = null;

  for (let page = 0; page < MAX_BUSINESS_STAFF_ASSIGNMENT_PAGES; page += 1) {
    const result = await listBusinessStaffPage({
      pageSize: MAX_BUSINESS_STAFF_PAGE_SIZE,
      pageToken,
    });
    staff.push(...result.staff);
    if (!result.nextPageToken) {
      return staff;
    }
    if (seenTokens.has(result.nextPageToken)) {
      throw {
        kind: 'service_unavailable',
        message: BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE,
      } satisfies BusinessStaffError;
    }
    seenTokens.add(result.nextPageToken);
    pageToken = result.nextPageToken;
  }

  throw {
    kind: 'service_unavailable',
    message: BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE,
  } satisfies BusinessStaffError;
}

/**
 * Business Owner: `createBusinessStaff`.
 * Passcode is sent as a string and must not be logged or persisted by callers.
 */
export async function createBusinessStaff(
  input: CreateBusinessStaffInput
): Promise<CreateBusinessStaffResponse> {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const email = input.email.trim();
  const passcode = input.passcode; // no trim — preserve leading zeros
  if (!firstName || !lastName || !email || !passcode) {
    throw {
      kind: 'invalid_argument',
      message: 'firstName, lastName, email, and passcode are required.',
    } satisfies BusinessStaffError;
  }

  let normalizedPhone: string | undefined;
  if (input.role === 'business_admin') {
    const phone = normalizeBusinessAdminLoginPhone(input.phone ?? '');
    if (!phone) {
      throw {
        kind: 'invalid_argument',
        message:
          !input.phone?.trim()
            ? 'Zambia mobile number is required for Business Admin.'
            : 'Enter a valid Zambia mobile number (+260 followed by 9 digits).',
      } satisfies BusinessStaffError;
    }
    normalizedPhone = phone;
  } else if (input.phone?.trim()) {
    normalizedPhone = input.phone.trim();
  }

  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      firstName,
      lastName,
      email,
      role: input.role,
      passcode,
    };
    if (input.username?.trim()) {
      payload.username = input.username.trim();
    }
    if (normalizedPhone) {
      payload.phone = normalizedPhone;
    }
    // Business Admin create never sends Store, Booth, or assignment fields.
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'createBusinessStaff'
    );
    const result = await callable(payload);
    return parseCreateBusinessStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `assignBusinessStaffToBooth` (initial assign or relocate).
 * Treat `created: false` as a successful idempotent retry.
 */
export async function assignBusinessStaffToBooth(
  input: AssignBusinessStaffToBoothInput
): Promise<MutateStaffAssignmentResponse> {
  const staffId = input.staffId.trim();
  const storeId = input.storeId.trim();
  const boothId = input.boothId.trim();
  if (!BUSINESS_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Staff ID (TB-AGT|TB-BAD-######).',
    } satisfies BusinessStaffError;
  }
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessStaffError;
  }
  if (!BUSINESS_BOOTH_ID_PATTERN.test(boothId)) {
    throw {
      kind: 'invalid_argument',
      message: 'boothId must be a canonical Booth ID (TB-BTH-######).',
    } satisfies BusinessStaffError;
  }
  if (
    !Number.isSafeInteger(input.expectedAssignmentVersion) ||
    input.expectedAssignmentVersion < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedAssignmentVersion must be a non-negative integer.',
    } satisfies BusinessStaffError;
  }
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      staffId,
      storeId,
      boothId,
      expectedAssignmentVersion: input.expectedAssignmentVersion,
    };
    if (input.reason?.trim()) {
      payload.reason = input.reason.trim();
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'assignBusinessStaffToBooth'
    );
    const result = await callable(payload);
    return parseMutateStaffAssignmentResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `unassignBusinessStaffFromBooth`.
 * Treat `created: false` as a successful idempotent retry.
 */
export async function unassignBusinessStaffFromBooth(
  input: UnassignBusinessStaffFromBoothInput
): Promise<MutateStaffAssignmentResponse> {
  const staffId = input.staffId.trim();
  if (!BUSINESS_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Staff ID (TB-AGT|TB-BAD-######).',
    } satisfies BusinessStaffError;
  }
  if (
    !Number.isSafeInteger(input.expectedAssignmentVersion) ||
    input.expectedAssignmentVersion < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedAssignmentVersion must be a non-negative integer.',
    } satisfies BusinessStaffError;
  }
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      staffId,
      expectedAssignmentVersion: input.expectedAssignmentVersion,
    };
    if (input.reason?.trim()) {
      payload.reason = input.reason.trim();
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'unassignBusinessStaffFromBooth'
    );
    const result = await callable(payload);
    return parseMutateStaffAssignmentResponse(result.data);
  } catch (err) {
    throw mapBusinessStaffError(err);
  }
}

/**
 * Business Owner: `provisionBusinessAgentAuth` for an Active Agent Staff row.
 * Treat `created: false` as success when Auth was already linked.
 * Callers must display publicAgentId only — never authUid.
 */
export async function provisionBusinessAgentAuth(
  input: ProvisionBusinessAgentAuthInput
): Promise<ProvisionBusinessAgentAuthResponse> {
  const staffId = input.staffId.trim();
  if (!AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Agent Staff ID (TB-AGT-######).',
    } satisfies BusinessStaffError;
  }
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'provisionBusinessAgentAuth'
    );
    const result = await callable({ staffId });
    return parseProvisionBusinessAgentAuthResponse(result.data);
  } catch (err) {
    throw mapProvisionAgentAuthError(err);
  }
}

/**
 * Business Owner: `provisionBusinessAdminAuth` for an Active BA Staff row
 * with a passcode already set. Treat `created: false` as success when Auth
 * was already linked. Callers must display publicBusinessAdminId only —
 * never authUid.
 */
export async function provisionBusinessAdminAuth(
  input: ProvisionBusinessAdminAuthInput
): Promise<ProvisionBusinessAdminAuthResponse> {
  const staffId = input.staffId.trim();
  if (!BUSINESS_ADMIN_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message:
        'staffId must be a canonical Business Admin Staff ID (TB-BAD-######).',
    } satisfies BusinessStaffError;
  }
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'provisionBusinessAdminAuth'
    );
    const result = await callable({ staffId });
    return parseProvisionBusinessAdminAuthResponse(result.data);
  } catch (err) {
    throw mapProvisionBusinessAdminAuthError(err);
  }
}
