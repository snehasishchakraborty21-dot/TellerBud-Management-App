import type {
  AdminCustomerWalletDirectoryItem,
  ListAdminCustomerWalletsResponse,
} from '../types/adminCustomerWalletDirectory';
import { ZAMBIAN_PHONE_E164 } from '../types/adminCustomerWalletDirectory';
import { CUSTOMER_REGISTRATION_STATUSES } from '../types/adminCustomers';
import type { CustomerRegistrationStatus } from '../types/adminCustomers';
import type { AdminCustomerWalletError } from '../types/adminCustomerWallet';
import { ADMIN_CUSTOMER_WALLET_PROVISIONING_STATES } from '../types/adminCustomerWallet';
import type { AdminCustomerWalletProvisioningState } from '../types/adminCustomerWallet';
import { isAdminCustomerWalletZmwAmount } from './adminCustomerWallet';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function invalid(message: string): AdminCustomerWalletError {
  return { kind: 'invalid_argument', message };
}

function readRegistrationStatus(value: unknown): CustomerRegistrationStatus {
  const raw = asTrimmedString(value);
  if (!(CUSTOMER_REGISTRATION_STATUSES as readonly string[]).includes(raw)) {
    throw invalid('Invalid Admin Customer Wallet registrationStatus.');
  }
  return raw as CustomerRegistrationStatus;
}

function readProvisioningState(
  value: unknown
): AdminCustomerWalletProvisioningState {
  const raw = asTrimmedString(value);
  if (
    !(ADMIN_CUSTOMER_WALLET_PROVISIONING_STATES as readonly string[]).includes(
      raw
    )
  ) {
    throw invalid('Invalid walletProvisioningState.');
  }
  return raw as AdminCustomerWalletProvisioningState;
}

function readRequiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw invalid(`Invalid Admin Customer Wallet field: ${field}.`);
  }
  return value;
}

function unavailableRow(
  identity: Omit<
    AdminCustomerWalletDirectoryItem,
    | 'walletProvisioningState'
    | 'currency'
    | 'availableBalance'
    | 'settledBalance'
    | 'heldBalance'
    | 'walletUpdatedAt'
  >,
  walletUpdatedAt: string | null
): AdminCustomerWalletDirectoryItem {
  return {
    ...identity,
    walletProvisioningState: 'unavailable',
    currency: null,
    availableBalance: null,
    settledBalance: null,
    heldBalance: null,
    walletUpdatedAt,
  };
}

/**
 * Strict directory-row parser. Provisioned rows must carry genuine ZMW
 * strings, including 0.00. Missing wallets keep null balances.
 * Malformed provisioned money is fail-closed as unavailable.
 */
export function parseAdminCustomerWalletDirectoryItem(
  value: unknown
): AdminCustomerWalletDirectoryItem {
  const root = asRecord(value);
  if (!root) {
    throw invalid('Invalid Admin Customer Wallet payload.');
  }

  const customerId = asTrimmedString(root.customerId);
  if (!customerId) {
    throw invalid('Invalid Admin Customer Wallet customerId.');
  }

  const phoneE164 = asTrimmedString(root.phoneE164);
  if (!ZAMBIAN_PHONE_E164.test(phoneE164)) {
    throw invalid('Admin Customer Wallet requires a verified +260 phone.');
  }

  const identity = {
    customerId,
    customerName: readNullableString(root.customerName),
    phoneE164,
    registrationStatus: readRegistrationStatus(root.registrationStatus),
    registrationComplete: readRequiredBoolean(
      root.registrationComplete,
      'registrationComplete'
    ),
  };

  const walletUpdatedAt = readNullableString(root.walletUpdatedAt);
  let walletProvisioningState: AdminCustomerWalletProvisioningState;
  try {
    walletProvisioningState = readProvisioningState(
      root.walletProvisioningState
    );
  } catch {
    return unavailableRow(identity, walletUpdatedAt);
  }

  if (walletProvisioningState !== 'provisioned') {
    return {
      ...identity,
      walletProvisioningState,
      currency: null,
      availableBalance: null,
      settledBalance: null,
      heldBalance: null,
      walletUpdatedAt:
        walletProvisioningState === 'unavailable' ? walletUpdatedAt : null,
    };
  }

  if (
    root.currency !== 'ZMW' ||
    !isAdminCustomerWalletZmwAmount(root.availableBalance) ||
    !isAdminCustomerWalletZmwAmount(root.settledBalance) ||
    !isAdminCustomerWalletZmwAmount(root.heldBalance)
  ) {
    return unavailableRow(identity, walletUpdatedAt);
  }

  return {
    ...identity,
    walletProvisioningState: 'provisioned',
    currency: 'ZMW',
    availableBalance: root.availableBalance,
    settledBalance: root.settledBalance,
    heldBalance: root.heldBalance,
    walletUpdatedAt,
  };
}

export function parseListAdminCustomerWalletsResponse(
  data: unknown
): ListAdminCustomerWalletsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.customers)) {
    throw invalid('Invalid listAdminCustomerWallets response.');
  }
  const nextRaw = root.nextPageToken;
  const nextPageToken =
    nextRaw === null || nextRaw === undefined
      ? null
      : typeof nextRaw === 'string' && nextRaw.trim() !== ''
        ? nextRaw.trim()
        : null;

  return {
    customers: root.customers.map((row) =>
      parseAdminCustomerWalletDirectoryItem(row)
    ),
    nextPageToken,
  };
}

export function adminCustomerWalletDirectoryDisplayName(
  customer: Pick<AdminCustomerWalletDirectoryItem, 'customerName' | 'customerId'>
): string {
  return customer.customerName?.trim() || customer.customerId;
}

export function adminCustomerWalletDirectoryInitials(
  customer: Pick<AdminCustomerWalletDirectoryItem, 'customerName'>
): string {
  const parts = (customer.customerName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const first = parts[0]?.[0] || '';
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] || '' : '';
  const initials = `${first}${second}`.toUpperCase();
  return initials || 'CU';
}

export function adminCustomerWalletRegistrationStatusLabel(
  status: CustomerRegistrationStatus
): string {
  return status === 'active' ? 'Active' : 'Incomplete';
}

/**
 * Normalize a Zambia mobile entry to +260XXXXXXXXX.
 * Accepts nine local digits or a complete +260 / 260 number.
 */
export function normalizeAdminCustomerWalletPhone(
  raw: string
): { ok: true; phoneE164: string } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, message: 'Mobile number is required.' };
  }

  const compact = trimmed.replace(/[\s()-]/g, '');
  if (/[^\d+]/.test(compact) || compact.slice(1).includes('+')) {
    return { ok: false, message: 'Enter a valid Zambia mobile number.' };
  }

  if (compact.startsWith('+') && !compact.startsWith('+260')) {
    return {
      ok: false,
      message: 'Only Zambia +260 mobile numbers are supported.',
    };
  }

  let local = compact;
  if (local.startsWith('+260')) local = local.slice(4);
  else if (local.startsWith('260') && local.length === 12) local = local.slice(3);

  if (!/^\d{9}$/.test(local)) {
    return {
      ok: false,
      message: 'Enter exactly nine local digits after +260.',
    };
  }

  return { ok: true, phoneE164: `+260${local}` };
}

export function normalizeAdminCustomerWalletCustomerId(
  raw: string
): { ok: true; customerId: string } | { ok: false; message: string } {
  const customerId = raw.trim();
  if (!customerId) {
    return { ok: false, message: 'Customer ID is required.' };
  }
  if (
    customerId.includes('/') ||
    customerId.includes('\\') ||
    customerId.length > 128
  ) {
    return { ok: false, message: 'Customer ID is invalid.' };
  }
  return { ok: true, customerId };
}
