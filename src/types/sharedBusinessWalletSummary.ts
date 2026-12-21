/**
 * Read-only Shared Global Wallet summary for live Business Owner and
 * Business Admin sessions. Business identity is never sent by the client.
 */

export const SHARED_BUSINESS_WALLET_PROVISIONING_STATES = [
  'provisioned',
  'not_provisioned',
  'unavailable',
] as const;

export type SharedBusinessWalletProvisioningState =
  (typeof SHARED_BUSINESS_WALLET_PROVISIONING_STATES)[number];

export interface SharedBusinessWalletBalances {
  currency: 'ZMW';
  settledBalanceNgwee: number;
  heldBalanceNgwee: number;
  availableBalanceNgwee: number;
}

export interface GetSharedBusinessWalletSummaryResponse {
  walletProvisioningState: SharedBusinessWalletProvisioningState;
  wallet: SharedBusinessWalletBalances | null;
}

export type SharedBusinessWalletSummaryErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface SharedBusinessWalletSummaryError {
  kind: SharedBusinessWalletSummaryErrorKind;
  message: string;
  code?: string;
}

export type SharedBusinessWalletSummaryRole =
  | 'business_owner'
  | 'business_admin';
