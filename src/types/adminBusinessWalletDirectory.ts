/**
 * Super Admin Business Global Wallet Directory DTOs.
 * listAdminBusinessWallets — us-central1 / sa_reads.
 */

import type { AdminBusinessWalletProvisioningState } from './adminBusinesses';
import type { AdminBusinessListStatus } from './adminBusinesses';

export const DEFAULT_ADMIN_BUSINESS_WALLETS_PAGE_SIZE = 20;
export const MAX_ADMIN_BUSINESS_WALLETS_PAGE_SIZE = 50;

export const ADMIN_BUSINESS_WALLET_DIRECTORY_ROW_KEYS = [
  'businessId',
  'name',
  'status',
  'ownerPublicId',
  'ownerName',
  'walletProvisioningState',
  'currency',
  'settledBalanceNgwee',
  'heldBalanceNgwee',
  'availableBalanceNgwee',
  'walletUpdatedAt',
  'lastWalletActivityAt',
] as const;

export interface AdminBusinessWalletDirectoryItem {
  businessId: string;
  name: string;
  status: AdminBusinessListStatus;
  ownerPublicId: string | null;
  ownerName: string | null;
  walletProvisioningState: AdminBusinessWalletProvisioningState;
  currency: 'ZMW' | null;
  settledBalanceNgwee: number | null;
  heldBalanceNgwee: number | null;
  availableBalanceNgwee: number | null;
  walletUpdatedAt: string | null;
  lastWalletActivityAt: string | null;
}

export interface ListAdminBusinessWalletsInput {
  pageSize?: number;
  pageToken?: string | null;
  status?: AdminBusinessListStatus | null;
  walletProvisioningState?: AdminBusinessWalletProvisioningState | null;
  businessId?: string;
}

export interface ListAdminBusinessWalletsResponse {
  businesses: AdminBusinessWalletDirectoryItem[];
  nextPageToken: string | null;
}

export type AdminBusinessWalletStatusFilter = 'ALL' | AdminBusinessListStatus;
export type AdminBusinessWalletProvisioningFilter =
  | 'ALL'
  | AdminBusinessWalletProvisioningState;
