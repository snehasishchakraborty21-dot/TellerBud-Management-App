/**
 * Super Admin Customer Wallet Directory DTOs.
 * listAdminCustomerWallets — us-central1 / sa_reads.
 */

import type { AdminCustomerWalletProvisioningState } from './adminCustomerWallet';
import type { CustomerRegistrationStatus } from './adminCustomers';

export const DEFAULT_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE = 20;
export const MAX_ADMIN_CUSTOMER_WALLETS_PAGE_SIZE = 50;

export const ZAMBIAN_PHONE_E164 = /^\+260\d{9}$/;

export interface AdminCustomerWalletDirectoryItem {
  customerId: string;
  customerName: string | null;
  phoneE164: string;
  registrationStatus: CustomerRegistrationStatus;
  registrationComplete: boolean;
  walletProvisioningState: AdminCustomerWalletProvisioningState;
  currency: 'ZMW' | null;
  availableBalance: string | null;
  settledBalance: string | null;
  heldBalance: string | null;
  walletUpdatedAt: string | null;
}

export interface ListAdminCustomerWalletsInput {
  pageSize?: number;
  pageToken?: string | null;
  customerId?: string;
  phoneE164?: string;
}

export interface ListAdminCustomerWalletsResponse {
  customers: AdminCustomerWalletDirectoryItem[];
  nextPageToken: string | null;
}

export type AdminCustomerWalletSearchMode = 'phone' | 'customerId';
