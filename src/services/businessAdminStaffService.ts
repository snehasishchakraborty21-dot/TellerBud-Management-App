import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminStaffError,
  parseGetBusinessAdminStaffResponse,
  parseListBusinessAdminStaffResponse,
} from '../auth/businessAdminStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminStaffAccountStatus,
  BusinessAdminStaffError,
  BusinessAdminStaffRole,
  GetBusinessAdminStaffResponse,
  ListBusinessAdminStaffInput,
  ListBusinessAdminStaffResponse,
} from '../types/businessAdminStaff';
import {
  BA_STAFF_ACCOUNT_STATUSES,
  BA_STAFF_ID_PATTERN,
  BA_STAFF_ROLES,
  DEFAULT_BA_STAFF_PAGE_SIZE,
  MAX_BA_STAFF_PAGE_SIZE,
} from '../types/businessAdminStaff';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Staff Directory requires a live Business Admin session.',
    } satisfies BusinessAdminStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view the Staff Directory.',
      code: 'unauthenticated',
    } satisfies BusinessAdminStaffError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_STAFF_PAGE_SIZE, 1),
    MAX_BA_STAFF_PAGE_SIZE
  );
}

/**
 * Business Admin: one page of `listBusinessAdminStaff`.
 * Never sends businessId. Never uses Owner staff callables.
 */
export async function listBusinessAdminStaffPage(
  input?: ListBusinessAdminStaffInput
): Promise<ListBusinessAdminStaffResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (input?.role != null && input.role !== undefined) {
      if (!(BA_STAFF_ROLES as readonly string[]).includes(input.role)) {
        throw {
          kind: 'invalid_argument',
          message: 'role must be business_admin or agent.',
        } satisfies BusinessAdminStaffError;
      }
      payload.role = input.role as BusinessAdminStaffRole;
    }
    if (input?.status != null && input.status !== undefined) {
      if (
        !(BA_STAFF_ACCOUNT_STATUSES as readonly string[]).includes(input.status)
      ) {
        throw {
          kind: 'invalid_argument',
          message: 'status must be Active, Inactive, or Suspended.',
        } satisfies BusinessAdminStaffError;
      }
      payload.status = input.status as BusinessAdminStaffAccountStatus;
    }
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminStaff'
    );
    const result = await callable(payload);
    return parseListBusinessAdminStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}

/** Business Admin: `getBusinessAdminStaff` by staffId only. */
export async function getBusinessAdminStaff(
  staffId: string
): Promise<GetBusinessAdminStaffResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = staffId.trim();
    if (!BA_STAFF_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'staffId must match TB-BAD-###### or TB-AGT-######.',
      } satisfies BusinessAdminStaffError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminStaff'
    );
    const result = await callable({ staffId: id });
    return parseGetBusinessAdminStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}
