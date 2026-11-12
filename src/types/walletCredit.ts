/** Live Firebase wallet credit lookup result (never from mock/localStorage). */
export interface WalletCreditCustomerLookup {
  customerId: string;
  customerName: string;
  phoneE164: string;
  currency: string;
  settledBalance: number;
  heldAmount: number;
  spendableAmount: number;
}

/** Exact request body for lookupCustomerForWalletCredit. */
export interface LookupCustomerForWalletCreditRequest {
  phoneE164: string;
}

/**
 * Exact request body for creditCustomerWallet.
 * `amount` must be a string in exact two-decimal ZMW form (e.g. "20.00").
 */
export interface CreditCustomerWalletRequest {
  customerId: string;
  amount: string;
  reason: string;
  idempotencyKey: string;
}

export interface CreditCustomerWalletResult {
  ledgerEntryId: string;
  created: boolean;
  customerId: string;
  /** Exact two-decimal amount string preserved from the submitted request when possible. */
  amount: string;
  settledBalance: number;
  heldAmount: number;
  spendableAmount: number;
}

export type WalletCreditErrorKind =
  | 'not_found'
  | 'permission'
  | 'conflict'
  | 'network'
  | 'validation'
  | 'unknown';

export interface WalletCreditError {
  kind: WalletCreditErrorKind;
  message: string;
  code?: string;
}

export type WalletCreditStep =
  | 'lookup'
  | 'details'
  | 'confirm'
  | 'success';
