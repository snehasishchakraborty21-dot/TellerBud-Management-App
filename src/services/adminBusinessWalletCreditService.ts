import { httpsCallable } from 'firebase/functions';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import { ADMIN_BUSINESS_ID_PATTERN } from '../types/adminBusinesses';

export interface BusinessWalletCreditReceipt {
  created: boolean;
  businessId: string;
  currency: 'ZMW';
  amount: string;
  reason: string;
  settledBalance: string;
  heldAmount: string;
  availableBalance: string;
  ledgerEntryId: string;
}

export async function creditBusinessWalletManually(input: {
  businessId: string;
  amount: string;
  reason: string;
  idempotencyKey: string;
}): Promise<BusinessWalletCreditReceipt> {
  if (!isFirebaseClientConfigured() || !getFirebaseAuth().currentUser) {
    throw new Error('Sign in as a Firebase Super Admin to credit this wallet.');
  }
  if (!ADMIN_BUSINESS_ID_PATTERN.test(input.businessId)) {
    throw new Error('Invalid business ID.');
  }
  const callable = httpsCallable(
    getFirebaseFunctions(),
    'creditBusinessWalletManually'
  );
  const { data } = await callable(input);
  if (!data || typeof data !== 'object') {
    throw new Error('Credit receipt was unavailable. Check the wallet before retrying.');
  }
  const receipt = data as Record<string, unknown>;
  if (
    typeof receipt.created !== 'boolean' ||
    receipt.businessId !== input.businessId ||
    receipt.currency !== 'ZMW' ||
    receipt.amount !== input.amount ||
    receipt.reason !== input.reason ||
    typeof receipt.settledBalance !== 'string' ||
    typeof receipt.heldAmount !== 'string' ||
    typeof receipt.availableBalance !== 'string' ||
    typeof receipt.ledgerEntryId !== 'string' ||
    !receipt.ledgerEntryId
  ) {
    throw new Error('Credit receipt did not match the request. Check the wallet before retrying.');
  }
  return receipt as unknown as BusinessWalletCreditReceipt;
}
