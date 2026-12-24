import { httpsCallable } from 'firebase/functions';
import {
  adminCustomerWalletDirectoryFailedPreconditionMessage,
  mapAdminCustomerWalletError,
  parseGetAdminCustomerWalletSummaryResponse,
  parseListAdminCustomerWalletActivityResponse,
} from '../auth/adminCustomerWallet';
import { parseListAdminCustomerWalletsResponse } from '../auth/adminCustomerWalletDirectory';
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
import type {
  ListAdminCustomerWalletsInput,
  ListAdminCustomerWalletsResponse,
} from '../types/adminCustomerWalletDirectory';
import {
  DEFAULT_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE,
  MAX_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE,
  ZAMBIAN_PHONE_E164,
} from '../types/adminCustomerWalletDirectory';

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

function clampDirectoryPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE, 1),
    MAX_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE
  );
}

/**
 * Super Admin: one page or exact lookup of `listAdminCustomerWallets`.
 * Payload allowlist: pageSize?, pageToken?, customerId?, phoneE164?.
 * Exact lookup never sends a directory pageToken, and never sends both
 * customerId and phoneE164.
 */
export async function listAdminCustomerWallets(
  input?: ListAdminCustomerWalletsInput
): Promise<ListAdminCustomerWalletsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const customerId = input?.customerId?.trim() || '';
    const phoneE164 = input?.phoneE164?.trim() || '';
    if (customerId && phoneE164) {
      throw {
        kind: 'invalid_argument',
        message: 'customerId and phoneE164 lookups are mutually exclusive.',
      } satisfies AdminCustomerWalletError;
    }

    const payload: Record<string, unknown> = {};
    if (customerId) {
      payload.customerId = requireDirectoryCustomerId(customerId);
    } else if (phoneE164) {
      if (!ZAMBIAN_PHONE_E164.test(phoneE164)) {
        throw {
          kind: 'invalid_argument',
          message: 'phoneE164 must be an exact +260 phone number.',
        } satisfies AdminCustomerWalletError;
      }
      payload.phoneE164 = phoneE164;
    } else {
      payload.pageSize = clampDirectoryPageSize(input?.pageSize);
      const token = input?.pageToken?.trim();
      if (token) payload.pageToken = token;
    }

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminCustomerWallets'
    );
    const result = await callable(payload);
    return parseListAdminCustomerWalletsResponse(result.data);
  } catch (err) {
    const mapped = mapAdminCustomerWalletError(err);
    if (mapped.kind === 'failed_precondition') {
      const serverMessage =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message?: string }).message || '')
          : '';
      throw {
        ...mapped,
        message: adminCustomerWalletDirectoryFailedPreconditionMessage(
          serverMessage
        ),
      } satisfies AdminCustomerWalletError;
    }
    throw mapped;
  }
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
