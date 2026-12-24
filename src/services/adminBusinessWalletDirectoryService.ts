import { httpsCallable } from 'firebase/functions';
import {
  mapAdminBusinessWalletDirectoryError,
  parseListAdminBusinessWalletsResponse,
} from '../auth/adminBusinessWalletDirectory';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminBusinessesError,
  AdminBusinessListStatus,
  AdminBusinessWalletProvisioningState,
} from '../types/adminBusinesses';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_BUSINESS_LIST_STATUSES,
} from '../types/adminBusinesses';
import type {
  ListAdminBusinessWalletsInput,
  ListAdminBusinessWalletsResponse,
} from '../types/adminBusinessWalletDirectory';
import {
  DEFAULT_ADMIN_BUSINESS_WALLETS_PAGE_SIZE,
  MAX_ADMIN_BUSINESS_WALLETS_PAGE_SIZE,
} from '../types/adminBusinessWalletDirectory';

const WALLET_PROVISIONING_STATES: readonly AdminBusinessWalletProvisioningState[] =
  ['provisioned', 'not_provisioned', 'unavailable'];

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Business wallet reads require a live Super Admin session.',
    } satisfies AdminBusinessesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Business wallets.',
      code: 'unauthenticated',
    } satisfies AdminBusinessesError;
  }
}

function clampDirectoryPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_BUSINESS_WALLETS_PAGE_SIZE, 1),
    MAX_ADMIN_BUSINESS_WALLETS_PAGE_SIZE
  );
}

function requireCanonicalBusinessId(businessId: string): string {
  const id = businessId.trim();
  if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies AdminBusinessesError;
  }
  return id;
}

function requireStatusFilter(
  status: AdminBusinessListStatus
): AdminBusinessListStatus {
  if (!(ADMIN_BUSINESS_LIST_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be Active or Suspended when provided.',
    } satisfies AdminBusinessesError;
  }
  return status;
}

function requireWalletFilter(
  state: AdminBusinessWalletProvisioningState
): AdminBusinessWalletProvisioningState {
  if (!(WALLET_PROVISIONING_STATES as readonly string[]).includes(state)) {
    throw {
      kind: 'invalid_argument',
      message:
        'walletProvisioningState must be provisioned, not_provisioned, or unavailable when provided.',
    } satisfies AdminBusinessesError;
  }
  return state;
}

/**
 * Super Admin: one page or exact lookup of `listAdminBusinessWallets`.
 * Payload allowlist: pageSize?, pageToken?, status?, walletProvisioningState?,
 * businessId?. Exact lookup never sends pagination or filter fields.
 */
export async function listAdminBusinessWallets(
  input?: ListAdminBusinessWalletsInput
): Promise<ListAdminBusinessWalletsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = input?.businessId?.trim() || '';
    const payload: Record<string, unknown> = {};

    if (businessId) {
      if (
        input?.pageSize !== undefined ||
        (input?.pageToken != null && String(input.pageToken).trim() !== '') ||
        input?.status ||
        input?.walletProvisioningState
      ) {
        throw {
          kind: 'invalid_argument',
          message:
            'Exact lookup does not accept directory pagination or filters.',
        } satisfies AdminBusinessesError;
      }
      payload.businessId = requireCanonicalBusinessId(businessId);
    } else {
      payload.pageSize = clampDirectoryPageSize(input?.pageSize);
      const token = input?.pageToken?.trim();
      if (token) payload.pageToken = token;
      if (input?.status) payload.status = requireStatusFilter(input.status);
      if (input?.walletProvisioningState) {
        payload.walletProvisioningState = requireWalletFilter(
          input.walletProvisioningState
        );
      }
    }

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminBusinessWallets'
    );
    const result = await callable(payload);
    return parseListAdminBusinessWalletsResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessWalletDirectoryError(err);
  }
}
