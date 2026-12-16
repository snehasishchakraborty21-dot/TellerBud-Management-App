import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminBoothsError,
  parseGetBusinessAdminBoothResponse,
  parseListBusinessAdminBoothsResponse,
} from '../auth/businessAdminBooths';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminBoothStatus,
  BusinessAdminBoothsError,
  GetBusinessAdminBoothInput,
  GetBusinessAdminBoothResponse,
  ListBusinessAdminBoothsInput,
  ListBusinessAdminBoothsResponse,
} from '../types/businessAdminBooths';
import {
  BA_BOOTH_ID_PATTERN,
  BA_BOOTH_STATUSES,
  DEFAULT_BA_BOOTHS_PAGE_SIZE,
  MAX_BA_BOOTHS_PAGE_SIZE,
} from '../types/businessAdminBooths';
import { BA_STORE_ID_PATTERN } from '../types/businessAdminStores';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Booths require a live Business Admin session.',
    } satisfies BusinessAdminBoothsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Admin to view booths.',
      code: 'unauthenticated',
    } satisfies BusinessAdminBoothsError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_BOOTHS_PAGE_SIZE, 1),
    MAX_BA_BOOTHS_PAGE_SIZE
  );
}

function assertStoreId(storeId: string): string {
  const trimmed = storeId.trim();
  if (!trimmed || !BA_STORE_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'storeId must match TB-STR-######.',
    } satisfies BusinessAdminBoothsError;
  }
  return trimmed;
}

/**
 * Business Admin: one page of `listBusinessAdminBooths` for a parent store.
 * Never sends businessId. Never uses Owner booth callables.
 */
export async function listBusinessAdminBoothsPage(
  input: ListBusinessAdminBoothsInput
): Promise<ListBusinessAdminBoothsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const storeId = assertStoreId(input.storeId);
    const payload: Record<string, unknown> = {
      storeId,
      pageSize: clampPageSize(input.pageSize),
    };
    if (input.status != null && input.status !== undefined) {
      if (!(BA_BOOTH_STATUSES as readonly string[]).includes(input.status)) {
        throw {
          kind: 'invalid_argument',
          message: 'status must be Active, Inactive, or Archived.',
        } satisfies BusinessAdminBoothsError;
      }
      payload.status = input.status as BusinessAdminBoothStatus;
    }
    if (input.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminBooths'
    );
    const result = await callable(payload);
    return parseListBusinessAdminBoothsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminBoothsError(err);
  }
}

/**
 * Business Admin: `getBusinessAdminBooth` by storeId + boothId.
 * Caller must treat parent mismatch as unavailable.
 */
export async function getBusinessAdminBooth(
  input: GetBusinessAdminBoothInput
): Promise<GetBusinessAdminBoothResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const storeId = assertStoreId(input.storeId);
    const boothId = input.boothId.trim();
    if (!BA_BOOTH_ID_PATTERN.test(boothId)) {
      throw {
        kind: 'invalid_argument',
        message: 'boothId must match TB-BTH-######.',
      } satisfies BusinessAdminBoothsError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminBooth'
    );
    const result = await callable({ storeId, boothId });
    return parseGetBusinessAdminBoothResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminBoothsError(err);
  }
}
