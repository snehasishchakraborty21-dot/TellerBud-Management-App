import { httpsCallable } from 'firebase/functions';
import {
  mapAdminCustomerWalletError,
  parseGetAdminCustomerWalletSummaryResponse,
  parseListAdminCustomerWalletActivityResponse,
} from '../auth/adminCustomerWallet';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminCustomerWalletError,
  GetAdminCustomerWalletSummaryResponse,
  ListAdminCustomerWalletActivityInput,
  ListAdminCustomerWalletActivityResponse,
} from '../types/adminCustomerWallet';
import {
  DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE,
  MAX_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE,
} from '../types/adminCustomerWallet';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Customer wallet reads require a live Super Admin session.',
    } satisfies AdminCustomerWalletError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Customer wallets.',
      code: 'unauthenticated',
    } satisfies AdminCustomerWalletError;
  }
}

function requireDirectoryCustomerId(customerId: string): string {
  const id = customerId.trim();
  if (!id || id.includes('/') || id.includes('\\') || id.length > 128) {
    throw {
      kind: 'invalid_argument',
      message: 'customerId must be a directory customer identifier.',
    } satisfies AdminCustomerWalletError;
  }
  return id;
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(
      pageSize ?? DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE,
      1
    ),
    MAX_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE
  );
}

/**
 * Super Admin: `getAdminCustomerWalletSummary` (us-central1).
 * Payload allowlist: customerId only.
 */
export async function getAdminCustomerWalletSummary(
  customerId: string
): Promise<GetAdminCustomerWalletSummaryResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const id = requireDirectoryCustomerId(customerId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminCustomerWalletSummary'
    );
    const result = await callable({ customerId: id });
    return parseGetAdminCustomerWalletSummaryResponse(result.data, id);
  } catch (err) {
    throw mapAdminCustomerWalletError(err);
  }
}

/**
 * Super Admin: one page of `listAdminCustomerWalletActivity` (us-central1).
 * Payload allowlist: customerId, pageSize?, pageToken? only.
 */
export async function listAdminCustomerWalletActivity(
  input: ListAdminCustomerWalletActivityInput
): Promise<ListAdminCustomerWalletActivityResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const id = requireDirectoryCustomerId(input.customerId);
    const payload: Record<string, unknown> = {
      customerId: id,
      pageSize: clampPageSize(input.pageSize),
    };
    const token = input.pageToken?.trim();
    if (token) payload.pageToken = token;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminCustomerWalletActivity'
    );
    const result = await callable(payload);
    return parseListAdminCustomerWalletActivityResponse(result.data, id);
  } catch (err) {
    throw mapAdminCustomerWalletError(err);
  }
}
