import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessStoresError,
  parseCreateBusinessStoreResponse,
  parseListBusinessStoresResponse,
  parseListPublicOperatingCitiesResponse,
} from '../auth/businessStores';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessStoreListItem,
  BusinessStoresError,
  CreateBusinessStoreInput,
  CreateBusinessStoreResponse,
  ListBusinessStoresResponse,
  ListPublicOperatingCitiesResponse,
} from '../types/businessStores';
import {
  DEFAULT_BUSINESS_STORES_PAGE_SIZE,
  MAX_BUSINESS_STORES_PAGE_SIZE,
} from '../types/businessStores';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Stores require a live Business Owner session.',
    } satisfies BusinessStoresError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Owner to manage stores.',
      code: 'unauthenticated',
    } satisfies BusinessStoresError;
  }
}

/**
 * Business Owner: one page of `listBusinessStores`.
 * businessId comes from the Owner session — not the client payload.
 */
export async function listBusinessStoresPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
  status?: 'Active' | 'Inactive' | 'Archived' | null;
}): Promise<ListBusinessStoresResponse> {
  try {
    await assertSignedInOwnerSession();
    const pageSize = Math.min(
      Math.max(
        input?.pageSize ?? DEFAULT_BUSINESS_STORES_PAGE_SIZE,
        1
      ),
      MAX_BUSINESS_STORES_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    if (input?.pageToken) {
      payload.pageToken = input.pageToken;
    }
    if (input?.status) {
      payload.status = input.status;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessStores'
    );
    const result = await callable(payload);
    return parseListBusinessStoresResponse(result.data);
  } catch (err) {
    throw mapBusinessStoresError(err);
  }
}

/**
 * Follows nextPageToken until exhausted so client search/filters cover
 * stores beyond the first page (default 20).
 */
export async function listAllBusinessStores(input?: {
  pageSize?: number;
  status?: 'Active' | 'Inactive' | 'Archived' | null;
}): Promise<BusinessStoreListItem[]> {
  const stores: BusinessStoreListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessStoresPage({
      pageSize: input?.pageSize ?? MAX_BUSINESS_STORES_PAGE_SIZE,
      pageToken,
      status: input?.status ?? null,
    });
    stores.push(...page.stores);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return stores;
}

/** Business Owner: `createBusinessStore` — { storeName, cityId, physicalAddress }. */
export async function createBusinessStore(
  input: CreateBusinessStoreInput
): Promise<CreateBusinessStoreResponse> {
  const storeName = input.storeName.trim();
  const cityId = input.cityId.trim();
  const physicalAddress = input.physicalAddress.trim();
  if (!storeName || !cityId || !physicalAddress) {
    throw {
      kind: 'invalid_argument',
      message: 'storeName, cityId, and physicalAddress are required.',
    } satisfies BusinessStoresError;
  }
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'createBusinessStore'
    );
    const result = await callable({ storeName, cityId, physicalAddress });
    return parseCreateBusinessStoreResponse(result.data);
  } catch (err) {
    throw mapBusinessStoresError(err);
  }
}

/**
 * Public: `listPublicOperatingCities` — active cities for pickers.
 * No Business-specific eligibility filter exists on the backend.
 */
export async function listPublicOperatingCities(): Promise<ListPublicOperatingCitiesResponse> {
  try {
    if (!isFirebaseClientConfigured()) {
      throw {
        kind: 'service_unavailable',
        message:
          'Firebase is not configured. Operating cities cannot be loaded.',
      } satisfies BusinessStoresError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listPublicOperatingCities'
    );
    const result = await callable({});
    return parseListPublicOperatingCitiesResponse(result.data);
  } catch (err) {
    throw mapBusinessStoresError(err);
  }
}
