import { httpsCallable } from 'firebase/functions';
import {
  assertValidStoreArchiveReason,
  assertValidStoreUpdateFieldLengths,
  mapBusinessStoresError,
  ownerStoreUpdateChangesAreEmpty,
  parseArchiveBusinessStoreResponse,
  parseCreateBusinessStoreResponse,
  parseListBusinessStoresResponse,
  parseListPublicOperatingCitiesResponse,
  parseUpdateBusinessStoreResponse,
} from '../auth/businessStores';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  ArchiveBusinessStoreInput,
  ArchiveBusinessStoreResponse,
  BusinessStoreListItem,
  BusinessStoresError,
  CreateBusinessStoreInput,
  CreateBusinessStoreResponse,
  ListBusinessStoresResponse,
  ListPublicOperatingCitiesResponse,
  UpdateBusinessStoreInput,
  UpdateBusinessStoreResponse,
} from '../types/businessStores';
import {
  BUSINESS_STORE_ID_PATTERN,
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

/**
 * Reload one Store from Owner listBusinessStores pages.
 * No dedicated getBusinessStore callable — never invent a row.
 */
export async function reloadBusinessStore(
  storeId: string
): Promise<BusinessStoreListItem> {
  const id = storeId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessStoresError;
  }
  const stores = await listAllBusinessStores();
  const found = stores.find((row) => row.storeId === id);
  if (!found) {
    throw {
      kind: 'not_found',
      message: 'Store or business was not found.',
    } satisfies BusinessStoresError;
  }
  return found;
}

/**
 * Business Owner: `updateBusinessStore` — { storeId, expectedVersion, changes }.
 * Send only allowlisted changed fields; never cityName/province.
 */
export async function updateBusinessStore(
  input: UpdateBusinessStoreInput
): Promise<UpdateBusinessStoreResponse> {
  const storeId = input.storeId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessStoresError;
  }
  if (
    typeof input.expectedVersion !== 'number' ||
    !Number.isSafeInteger(input.expectedVersion) ||
    input.expectedVersion < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedVersion must be a non-negative integer.',
    } satisfies BusinessStoresError;
  }
  const changes: Record<string, string> = {};
  if (input.changes.storeName !== undefined) {
    changes.storeName = input.changes.storeName;
  }
  if (input.changes.cityId !== undefined) {
    changes.cityId = input.changes.cityId;
  }
  if (input.changes.physicalAddress !== undefined) {
    changes.physicalAddress = input.changes.physicalAddress;
  }
  if (ownerStoreUpdateChangesAreEmpty(changes)) {
    throw {
      kind: 'invalid_argument',
      message:
        'changes must include at least one editable Store field (storeName, cityId, physicalAddress).',
    } satisfies BusinessStoresError;
  }
  assertValidStoreUpdateFieldLengths(changes);

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateBusinessStore'
    );
    const result = await callable({
      storeId,
      expectedVersion: input.expectedVersion,
      changes,
    });
    return parseUpdateBusinessStoreResponse(result.data);
  } catch (err) {
    throw mapBusinessStoresError(err);
  }
}

/**
 * Business Owner: `archiveBusinessStore` — soft archive (not physical delete).
 * Payload: { storeId, expectedVersion, reason }.
 */
export async function archiveBusinessStore(
  input: ArchiveBusinessStoreInput
): Promise<ArchiveBusinessStoreResponse> {
  const storeId = input.storeId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessStoresError;
  }
  if (
    typeof input.expectedVersion !== 'number' ||
    !Number.isSafeInteger(input.expectedVersion) ||
    input.expectedVersion < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedVersion must be a non-negative integer.',
    } satisfies BusinessStoresError;
  }
  const reason = assertValidStoreArchiveReason(input.reason);

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'archiveBusinessStore'
    );
    const result = await callable({
      storeId,
      expectedVersion: input.expectedVersion,
      reason,
    });
    return parseArchiveBusinessStoreResponse(result.data);
  } catch (err) {
    throw mapBusinessStoresError(err);
  }
}
