import { httpsCallable } from 'firebase/functions';
import {
  assertValidBoothArchiveReason,
  assertValidBoothUpdateFieldLengths,
  mapBusinessBoothsError,
  ownerBoothUpdateChangesAreEmpty,
  parseArchiveBusinessBoothResponse,
  parseCreateBusinessBoothResponse,
  parseListBusinessBoothsResponse,
  parseUpdateBusinessBoothResponse,
} from '../auth/businessBooths';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  ArchiveBusinessBoothInput,
  ArchiveBusinessBoothResponse,
  BusinessBoothListItem,
  BusinessBoothsError,
  CreateBusinessBoothInput,
  CreateBusinessBoothResponse,
  ListBusinessBoothsResponse,
  UpdateBusinessBoothInput,
  UpdateBusinessBoothResponse,
} from '../types/businessBooths';
import {
  BUSINESS_BOOTH_ID_PATTERN,
  DEFAULT_BUSINESS_BOOTHS_PAGE_SIZE,
  MAX_BUSINESS_BOOTHS_PAGE_SIZE,
} from '../types/businessBooths';
import { BUSINESS_STORE_ID_PATTERN } from '../types/businessStores';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Booths require a live Business Owner session.',
    } satisfies BusinessBoothsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Owner to manage booths.',
      code: 'unauthenticated',
    } satisfies BusinessBoothsError;
  }
}

/**
 * Business Owner: one page of `listBusinessBooths` for a Store.
 */
export async function listBusinessBoothsPage(input: {
  storeId: string;
  pageSize?: number;
  pageToken?: string | null;
  status?: 'Active' | 'Inactive' | 'Archived' | null;
}): Promise<ListBusinessBoothsResponse> {
  const storeId = input.storeId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessBoothsError;
  }
  try {
    await assertSignedInOwnerSession();
    const pageSize = Math.min(
      Math.max(input.pageSize ?? DEFAULT_BUSINESS_BOOTHS_PAGE_SIZE, 1),
      MAX_BUSINESS_BOOTHS_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { storeId, pageSize };
    if (input.pageToken) {
      payload.pageToken = input.pageToken;
    }
    if (input.status) {
      payload.status = input.status;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessBooths'
    );
    const result = await callable(payload);
    return parseListBusinessBoothsResponse(result.data);
  } catch (err) {
    throw mapBusinessBoothsError(err);
  }
}

/**
 * Follows nextPageToken until exhausted so client search/filters cover
 * every Booth under the Store.
 */
export async function listAllBusinessBooths(input: {
  storeId: string;
  pageSize?: number;
  status?: 'Active' | 'Inactive' | 'Archived' | null;
}): Promise<BusinessBoothListItem[]> {
  const booths: BusinessBoothListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessBoothsPage({
      storeId: input.storeId,
      pageSize: input.pageSize ?? MAX_BUSINESS_BOOTHS_PAGE_SIZE,
      pageToken,
      status: input.status ?? null,
    });
    booths.push(...page.booths);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return booths;
}

/** Business Owner: `createBusinessBooth` — { storeId, boothName }. */
export async function createBusinessBooth(
  input: CreateBusinessBoothInput
): Promise<CreateBusinessBoothResponse> {
  const storeId = input.storeId.trim();
  const boothName = input.boothName.trim();
  if (!storeId || !boothName) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId and boothName are required.',
    } satisfies BusinessBoothsError;
  }
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessBoothsError;
  }
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'createBusinessBooth'
    );
    const result = await callable({ storeId, boothName });
    return parseCreateBusinessBoothResponse(result.data);
  } catch (err) {
    throw mapBusinessBoothsError(err);
  }
}

/**
 * Reload one Booth from Owner listBusinessBooths pages for its parent Store.
 * No dedicated getBusinessBooth callable — never invent a row.
 */
export async function reloadBusinessBooth(input: {
  storeId: string;
  boothId: string;
}): Promise<BusinessBoothListItem> {
  const storeId = input.storeId.trim();
  const boothId = input.boothId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessBoothsError;
  }
  if (!BUSINESS_BOOTH_ID_PATTERN.test(boothId)) {
    throw {
      kind: 'invalid_argument',
      message: 'boothId must be a canonical Booth ID (TB-BTH-######).',
    } satisfies BusinessBoothsError;
  }
  const booths = await listAllBusinessBooths({ storeId });
  const found = booths.find((row) => row.boothId === boothId);
  if (!found) {
    throw {
      kind: 'not_found',
      message: 'Booth or parent store was not found.',
    } satisfies BusinessBoothsError;
  }
  return found;
}

/**
 * Business Owner: `updateBusinessBooth` — { storeId, boothId, expectedVersion, changes }.
 * Send only boothName when changed.
 */
export async function updateBusinessBooth(
  input: UpdateBusinessBoothInput
): Promise<UpdateBusinessBoothResponse> {
  const storeId = input.storeId.trim();
  const boothId = input.boothId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessBoothsError;
  }
  if (!BUSINESS_BOOTH_ID_PATTERN.test(boothId)) {
    throw {
      kind: 'invalid_argument',
      message: 'boothId must be a canonical Booth ID (TB-BTH-######).',
    } satisfies BusinessBoothsError;
  }
  if (
    typeof input.expectedVersion !== 'number' ||
    !Number.isSafeInteger(input.expectedVersion) ||
    input.expectedVersion < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedVersion must be a non-negative integer.',
    } satisfies BusinessBoothsError;
  }
  const changes: Record<string, string> = {};
  if (input.changes.boothName !== undefined) {
    changes.boothName = input.changes.boothName;
  }
  if (ownerBoothUpdateChangesAreEmpty(changes)) {
    throw {
      kind: 'invalid_argument',
      message:
        'changes must include at least one editable Booth field (boothName).',
    } satisfies BusinessBoothsError;
  }
  assertValidBoothUpdateFieldLengths(changes);

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateBusinessBooth'
    );
    const result = await callable({
      storeId,
      boothId,
      expectedVersion: input.expectedVersion,
      changes,
    });
    return parseUpdateBusinessBoothResponse(result.data);
  } catch (err) {
    throw mapBusinessBoothsError(err);
  }
}

/**
 * Business Owner: `archiveBusinessBooth` — soft archive (not physical delete).
 * Payload: { storeId, boothId, expectedVersion, reason }.
 */
export async function archiveBusinessBooth(
  input: ArchiveBusinessBoothInput
): Promise<ArchiveBusinessBoothResponse> {
  const storeId = input.storeId.trim();
  const boothId = input.boothId.trim();
  if (!BUSINESS_STORE_ID_PATTERN.test(storeId)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must be a canonical Store ID (TB-STR-######).',
    } satisfies BusinessBoothsError;
  }
  if (!BUSINESS_BOOTH_ID_PATTERN.test(boothId)) {
    throw {
      kind: 'invalid_argument',
      message: 'boothId must be a canonical Booth ID (TB-BTH-######).',
    } satisfies BusinessBoothsError;
  }
  if (
    typeof input.expectedVersion !== 'number' ||
    !Number.isSafeInteger(input.expectedVersion) ||
    input.expectedVersion < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedVersion must be a non-negative integer.',
    } satisfies BusinessBoothsError;
  }
  const reason = assertValidBoothArchiveReason(input.reason);

  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'archiveBusinessBooth'
    );
    const result = await callable({
      storeId,
      boothId,
      expectedVersion: input.expectedVersion,
      reason,
    });
    return parseArchiveBusinessBoothResponse(result.data);
  } catch (err) {
    throw mapBusinessBoothsError(err);
  }
}
