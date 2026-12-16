import { httpsCallable } from 'firebase/functions';
import {
  mapAdminCustomersError,
  parseGetAdminCustomerResponse,
  parseListAdminCustomersResponse,
} from '../auth/adminCustomers';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminCustomersError,
  GetAdminCustomerResponse,
  ListAdminCustomersInput,
  ListAdminCustomersResponse,
} from '../types/adminCustomers';
import {
  DEFAULT_ADMIN_CUSTOMERS_PAGE_SIZE,
  MAX_ADMIN_CUSTOMERS_PAGE_SIZE,
} from '../types/adminCustomers';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Customer directory requires a live Super Admin session.',
    } satisfies AdminCustomersError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Customers.',
      code: 'unauthenticated',
    } satisfies AdminCustomersError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_CUSTOMERS_PAGE_SIZE, 1),
    MAX_ADMIN_CUSTOMERS_PAGE_SIZE
  );
}

/**
 * Super Admin: one page of `listAdminCustomers` (us-central1).
 * Payload allowlist: pageSize?, pageToken? only — never businessId/role/search.
 */
export async function listAdminCustomersPage(
  input?: ListAdminCustomersInput
): Promise<ListAdminCustomersResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const token = input?.pageToken?.trim();
    if (token) payload.pageToken = token;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminCustomers'
    );
    const result = await callable(payload);
    return parseListAdminCustomersResponse(result.data);
  } catch (err) {
    throw mapAdminCustomersError(err);
  }
}

/**
 * Super Admin: `getAdminCustomer` by customerId (Auth uid) only.
 * Never substitutes a list row or mock Customer.
 */
export async function getAdminCustomer(
  customerId: string
): Promise<GetAdminCustomerResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const id = customerId.trim();
    if (!id) {
      throw {
        kind: 'invalid_argument',
        message: 'customerId is required.',
      } satisfies AdminCustomersError;
    }
    const callable = httpsCallable(getFirebaseFunctions(), 'getAdminCustomer');
    const result = await callable({ customerId: id });
    return parseGetAdminCustomerResponse(result.data);
  } catch (err) {
    throw mapAdminCustomersError(err);
  }
}
