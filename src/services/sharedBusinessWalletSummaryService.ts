import { httpsCallable } from 'firebase/functions';
import {
  mapSharedBusinessWalletSummaryError,
  parseSharedBusinessWalletSummaryResponse,
} from '../auth/sharedBusinessWalletSummary';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  GetSharedBusinessWalletSummaryResponse,
  SharedBusinessWalletSummaryError,
  SharedBusinessWalletSummaryRole,
} from '../types/sharedBusinessWalletSummary';

const EMPTY_WALLET_SUMMARY_PAYLOAD = {};

async function assertSignedInWalletSession(
  role: SharedBusinessWalletSummaryRole
): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Shared Global Wallet requires a live session.',
    } satisfies SharedBusinessWalletSummaryError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        role === 'business_owner'
          ? 'Sign in as an active Business Owner to view the Shared Global Wallet.'
          : 'Sign in as an active Business Admin to view the Shared Global Wallet.',
      code: 'unauthenticated',
    } satisfies SharedBusinessWalletSummaryError;
  }
}

async function callWalletSummary(
  callableName: 'getBusinessOwnerWalletSummary' | 'getBusinessAdminWalletSummary',
  role: SharedBusinessWalletSummaryRole
): Promise<GetSharedBusinessWalletSummaryResponse> {
  try {
    await assertSignedInWalletSession(role);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      callableName
    );
    const result = await callable(EMPTY_WALLET_SUMMARY_PAYLOAD);
    return parseSharedBusinessWalletSummaryResponse(result.data);
  } catch (err) {
    throw mapSharedBusinessWalletSummaryError(err);
  }
}

/** Business Owner: empty-payload `getBusinessOwnerWalletSummary`. */
export async function getBusinessOwnerWalletSummary(): Promise<GetSharedBusinessWalletSummaryResponse> {
  return callWalletSummary('getBusinessOwnerWalletSummary', 'business_owner');
}

/** Business Admin: empty-payload `getBusinessAdminWalletSummary`. */
export async function getBusinessAdminWalletSummary(): Promise<GetSharedBusinessWalletSummaryResponse> {
  return callWalletSummary('getBusinessAdminWalletSummary', 'business_admin');
}

export async function getSharedBusinessWalletSummaryForRole(
  role: SharedBusinessWalletSummaryRole
): Promise<GetSharedBusinessWalletSummaryResponse> {
  if (role === 'business_owner') {
    return getBusinessOwnerWalletSummary();
  }
  return getBusinessAdminWalletSummary();
}
