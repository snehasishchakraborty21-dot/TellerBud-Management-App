import { httpsCallable } from 'firebase/functions';
import {
  mapAdminServiceModesError,
  parseGetAdminServiceModeResponse,
  parseListAdminServiceModesResponse,
} from '../auth/adminServiceModes';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminServiceModesError,
  GetAdminServiceModeResponse,
  ListAdminServiceModesInput,
  ListAdminServiceModesResponse,
} from '../types/adminServiceModes';
import {
  DEFAULT_ADMIN_SERVICE_MODES_PAGE_SIZE,
  MAX_ADMIN_SERVICE_MODES_PAGE_SIZE,
} from '../types/adminServiceModes';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Service Modes require a live Super Admin session.',
    } satisfies AdminServiceModesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Service Modes.',
      code: 'unauthenticated',
    } satisfies AdminServiceModesError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_SERVICE_MODES_PAGE_SIZE, 1),
    MAX_ADMIN_SERVICE_MODES_PAGE_SIZE
  );
}

/**
 * Super Admin: one page of `listAdminServiceModes` (us-central1).
 * Payload allowlist: pageSize?, pageToken? only.
 */
export async function listAdminServiceModesPage(
  input?: ListAdminServiceModesInput
): Promise<ListAdminServiceModesResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const token = input?.pageToken?.trim();
    if (token) payload.pageToken = token;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminServiceModes'
    );
    const result = await callable(payload);
    return parseListAdminServiceModesResponse(result.data);
  } catch (err) {
    throw mapAdminServiceModesError(err);
  }
}

/**
 * Super Admin: `getAdminServiceMode` by canonical serviceCode only.
 * Never substitutes a list row or mock Service Mode.
 */
export async function getAdminServiceMode(
  serviceCode: string
): Promise<GetAdminServiceModeResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const code = serviceCode.trim();
    if (!code) {
      throw {
        kind: 'invalid_argument',
        message: 'serviceCode is required.',
      } satisfies AdminServiceModesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminServiceMode'
    );
    const result = await callable({ serviceCode: code });
    return parseGetAdminServiceModeResponse(result.data);
  } catch (err) {
    throw mapAdminServiceModesError(err);
  }
}
