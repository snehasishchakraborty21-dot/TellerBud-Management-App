/**
 * Super Admin customer wallet read DTOs.
 * getAdminCustomerWalletSummary / listAdminCustomerWalletActivity.
 * customerId is the directory Auth uid. No wallet path, phone lookup, or businessId.
 */

export const ADMIN_CUSTOMER_WALLET_PROVISIONING_STATES = [
  'not_provisioned',
  'provisioned',
  'unavailable',
] as const;

export type AdminCustomerWalletProvisioningState =
  (typeof ADMIN_CUSTOMER_WALLET_PROVISIONING_STATES)[number];

export const ADMIN_CUSTOMER_WALLET_SUPPORTED_ACTIVITY_TYPES = [
  'hold_created',
  'hold_settled',
  'hold_released',
  'manual_credit',
] as const;

export type AdminCustomerWalletSupportedActivityType =
  (typeof ADMIN_CUSTOMER_WALLET_SUPPORTED_ACTIVITY_TYPES)[number];

export const ADMIN_CUSTOMER_WALLET_ACTIVITY_TYPES = [
  ...ADMIN_CUSTOMER_WALLET_SUPPORTED_ACTIVITY_TYPES,
  'unsupported',
  'test_data',
  'emulator_seed',
] as const;

export type AdminCustomerWalletActivityType =
  (typeof ADMIN_CUSTOMER_WALLET_ACTIVITY_TYPES)[number];

export const ADMIN_CUSTOMER_WALLET_ACTIVITY_STATUSES = [
  'ok',
  'unsupported_wallet_activity',
] as const;

export type AdminCustomerWalletActivityStatus =
  (typeof ADMIN_CUSTOMER_WALLET_ACTIVITY_STATUSES)[number];

export const DEFAULT_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE = 20;
export const MAX_ADMIN_CUSTOMER_WALLET_ACTIVITY_PAGE_SIZE = 50;

export interface AdminCustomerWalletSummary {
  currency: 'ZMW';
  settledBalance: string;
  heldAmount: string;
  availableAmount: string;
}

export interface GetAdminCustomerWalletSummaryResponse {
  customerId: string;
  walletProvisioningState: AdminCustomerWalletProvisioningState;
  wallet: AdminCustomerWalletSummary | null;
}

export interface AdminCustomerWalletActivityItem {
  entryId: string;
  type: AdminCustomerWalletActivityType;
  /** Null when the row is unsupported and amount must not be guessed. */
  amount: string | null;
  createdAt: string | null;
  reference: string | null;
  settledBalanceAfter: string | null;
  heldAmountAfter: string | null;
  availableAmountAfter: string | null;
}

export interface ListAdminCustomerWalletActivityInput {
  customerId: string;
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListAdminCustomerWalletActivityResponse {
  customerId: string;
  walletProvisioningState: AdminCustomerWalletProvisioningState;
  activityStatus: AdminCustomerWalletActivityStatus;
  includesTestData: boolean;
  entries: AdminCustomerWalletActivityItem[];
  nextPageToken: string | null;
}

export type AdminCustomerWalletErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminCustomerWalletError {
  kind: AdminCustomerWalletErrorKind;
  message: string;
  code?: string;
}
