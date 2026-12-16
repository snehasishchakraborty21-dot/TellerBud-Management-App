import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminStoresError,
  parseGetBusinessAdminStoreResponse,
  parseListBusinessAdminStoresResponse,
} from '../auth/businessAdminStores';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminStoreStatus,
  BusinessAdminStoresError,
  GetBusinessAdminStoreResponse,
  ListBusinessAdminStoresInput,
  ListBusinessAdminStoresResponse,
} from '../types/businessAdminStores';
import {
  BA_STORE_ID_PATTERN,
  BA_STORE_STATUSES,
  DEFAULT_BA_STORES_PAGE_SIZE,
  MAX_BA_STORES_PAGE_SIZE,
} from '../types/businessAdminStores';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Stores require a live Business Admin session.',
    } satisfies BusinessAdminStoresError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Admin to view Stores & Booths.',
      code: 'unauthenticated',
    } satisfies BusinessAdminStoresError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_STORES_PAGE_SIZE, 1),
    MAX_BA_STORES_PAGE_SIZE
  );
}

/**
 * Business Admin: one page of `listBusinessAdminStores`.
 * Never sends businessId. Never uses Owner store callables.
 */
export async function listBusinessAdminStoresPage(
  input?: ListBusinessAdminStoresInput
): Promise<ListBusinessAdminStoresResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (input?.status != null && input.status !== undefined) {
      if (!(BA_STORE_STATUSES as readonly string[]).includes(input.status)) {
        throw {
          kind: 'invalid_argument',
          message: 'status must be Active, Inactive, or Archived.',
        } satisfies BusinessAdminStoresError;
      }
      payload.status = input.status as BusinessAdminStoreStatus;
    }
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminStores'
    );
    const result = await callable(payload);
    return parseListBusinessAdminStoresResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStoresError(err);
  }
}

/** Business Admin: `getBusinessAdminStore` by storeId only. */
export async function getBusinessAdminStore(
  storeId: string
): Promise<GetBusinessAdminStoreResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = storeId.trim();
    if (!BA_STORE_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'storeId must match TB-STR-######.',
      } satisfies BusinessAdminStoresError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminStore'
    );
    const result = await callable({ storeId: id });
    return parseGetBusinessAdminStoreResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStoresError(err);
  }
}
