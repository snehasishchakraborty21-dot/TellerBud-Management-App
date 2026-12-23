import { httpsCallable } from 'firebase/functions';
import {
  buildBusinessWalletLedgerListPayload,
  isCanonicalBusinessWalletLedgerBusinessId,
  mapBusinessWalletLedgerError,
  parseListBusinessWalletLedgerResponse,
} from '../auth/businessWalletLedger';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessWalletLedgerError,
  BusinessWalletLedgerListFilters,
  BusinessWalletLedgerRole,
  ListBusinessWalletLedgerResponse,
} from '../types/businessWalletLedger';

async function assertSignedInLedgerSession(
  role: BusinessWalletLedgerRole
): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Wallet Ledger requires a live session.',
    } satisfies BusinessWalletLedgerError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        role === 'super_admin'
          ? 'Sign in as Super Admin to view the Wallet Ledger.'
          : role === 'business_owner'
            ? 'Sign in as an active Business Owner to view the Wallet Ledger.'
            : 'Sign in as an active Business Admin to view the Wallet Ledger.',
      code: 'unauthenticated',
    } satisfies BusinessWalletLedgerError;
  }
}

async function callLedger(
  callableName:
    | 'listAdminBusinessWalletLedger'
    | 'listBusinessOwnerWalletLedger'
    | 'listBusinessAdminWalletLedger',
  role: BusinessWalletLedgerRole,
  payload: Record<string, unknown>,
  expectedBusinessId: string
): Promise<ListBusinessWalletLedgerResponse> {
  try {
    await assertSignedInLedgerSession(role);
    const callable = httpsCallable(getFirebaseFunctions(), callableName);
    const result = await callable(payload);
    return parseListBusinessWalletLedgerResponse(result.data, {
      expectedBusinessId,
      role,
    });
  } catch (err) {
    throw mapBusinessWalletLedgerError(err);
  }
}

/** Super Admin: `listAdminBusinessWalletLedger` for one authorised Business. */
export async function listAdminBusinessWalletLedger(
  businessId: string,
  filters: BusinessWalletLedgerListFilters = {}
): Promise<ListBusinessWalletLedgerResponse> {
  if (!isCanonicalBusinessWalletLedgerBusinessId(businessId)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies BusinessWalletLedgerError;
  }
  const trimmed = businessId.trim();
  const payload = buildBusinessWalletLedgerListPayload(filters, trimmed);
  return callLedger(
    'listAdminBusinessWalletLedger',
    'super_admin',
    payload,
    trimmed
  );
}

/**
 * Business Owner: `listBusinessOwnerWalletLedger`.
 * Business identity is resolved by the backend session only.
 */
export async function listBusinessOwnerWalletLedger(
  sessionBusinessId: string,
  filters: BusinessWalletLedgerListFilters = {}
): Promise<ListBusinessWalletLedgerResponse> {
  if (!isCanonicalBusinessWalletLedgerBusinessId(sessionBusinessId)) {
    throw {
      kind: 'permission',
      message: 'This account is not authorised to view the Wallet Ledger.',
    } satisfies BusinessWalletLedgerError;
  }
  const payload = buildBusinessWalletLedgerListPayload(filters);
  return callLedger(
    'listBusinessOwnerWalletLedger',
    'business_owner',
    payload,
    sessionBusinessId.trim()
  );
}

/**
 * Business Admin: `listBusinessAdminWalletLedger`.
 * Business identity is resolved by the backend session only.
 */
export async function listBusinessAdminWalletLedger(
  sessionBusinessId: string,
  filters: BusinessWalletLedgerListFilters = {}
): Promise<ListBusinessWalletLedgerResponse> {
  if (!isCanonicalBusinessWalletLedgerBusinessId(sessionBusinessId)) {
    throw {
      kind: 'permission',
      message: 'This account is not authorised to view the Wallet Ledger.',
    } satisfies BusinessWalletLedgerError;
  }
  const payload = buildBusinessWalletLedgerListPayload(filters);
  return callLedger(
    'listBusinessAdminWalletLedger',
    'business_admin',
    payload,
    sessionBusinessId.trim()
  );
}

export async function listBusinessWalletLedgerForRole(
  role: BusinessWalletLedgerRole,
  businessId: string,
  filters: BusinessWalletLedgerListFilters = {}
): Promise<ListBusinessWalletLedgerResponse> {
  if (role === 'super_admin') {
    return listAdminBusinessWalletLedger(businessId, filters);
  }
  if (role === 'business_owner') {
    return listBusinessOwnerWalletLedger(businessId, filters);
  }
  return listBusinessAdminWalletLedger(businessId, filters);
}
