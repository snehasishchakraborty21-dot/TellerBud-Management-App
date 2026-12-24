import type {
  AdminBusinessWalletDirectoryItem,
  ListAdminBusinessWalletsResponse,
} from '../types/adminBusinessWalletDirectory';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_BUSINESS_LIST_STATUSES,
} from '../types/adminBusinesses';
import type {
  AdminBusinessListStatus,
  AdminBusinessWalletProvisioningState,
  AdminBusinessesError,
} from '../types/adminBusinesses';
import { formatAdminBusinessWalletNgweeAsZmw } from './adminBusinesses';

const WALLET_PROVISIONING_STATES: readonly AdminBusinessWalletProvisioningState[] =
  ['provisioned', 'not_provisioned', 'unavailable'];

const DASH = '—';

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

function invalid(message: string): AdminBusinessesError {
  return { kind: 'service_unavailable', message };
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isAdminBusinessListStatus(
  value: string
): value is AdminBusinessListStatus {
  return (ADMIN_BUSINESS_LIST_STATUSES as readonly string[]).includes(value);
}

function isWalletProvisioningState(
  value: string
): value is AdminBusinessWalletProvisioningState {
  return (WALLET_PROVISIONING_STATES as readonly string[]).includes(value);
}

/**
 * Integer ngwee → ZMW listing amount without a currency prefix.
 * Uses whole-ngwee arithmetic so 1 ngwee stays 0.01.
 */
export function formatAdminBusinessWalletListingNgwee(
  ngwee: number | null | undefined
): string {
  if (ngwee === null || ngwee === undefined) return DASH;
  if (!isNonNegativeSafeInteger(ngwee)) return DASH;
  const whole = (ngwee - (ngwee % 100)) / 100;
  const fraction = String(ngwee % 100).padStart(2, '0');
  return `${whole.toLocaleString('en-US')}.${fraction}`;
}

/** Card amount including ZMW. Reuses the established Business wallet formatter. */
export function formatAdminBusinessWalletCardNgwee(
  provisioning: AdminBusinessWalletProvisioningState,
  currency: 'ZMW' | null,
  ngwee: number | null | undefined
): string {
  if (provisioning !== 'provisioned') return DASH;
  if (currency !== 'ZMW') return DASH;
  if (!isNonNegativeSafeInteger(ngwee)) return DASH;
  return formatAdminBusinessWalletNgweeAsZmw(ngwee);
}

export function formatAdminBusinessWalletDirectoryTimestamp(
  iso: string | null | undefined
): string {
  if (!iso) return DASH;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return DASH;
  return date.toLocaleString('en-GB', {
    timeZone: 'Africa/Lusaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function adminBusinessWalletProvisioningLabel(
  state: AdminBusinessWalletProvisioningState
): string {
  switch (state) {
    case 'provisioned':
      return 'Provisioned';
    case 'not_provisioned':
      return 'Not Provisioned';
    default:
      return 'Unavailable';
  }
}

export function normalizeAdminBusinessWalletBusinessId(
  raw: string
): { ok: true; businessId: string } | { ok: false; message: string } {
  const businessId = raw.trim();
  if (!businessId) {
    return { ok: false, message: 'Business ID is required.' };
  }
  if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
    return {
      ok: false,
      message: 'Enter a canonical Business ID such as TB-BIZ-123456.',
    };
  }
  return { ok: true, businessId };
}

export function isCanonicalAdminBusinessWalletBusinessId(
  value: string | null | undefined
): boolean {
  return Boolean(value && ADMIN_BUSINESS_ID_PATTERN.test(value.trim()));
}

function unavailableRow(
  identity: Omit<
    AdminBusinessWalletDirectoryItem,
    | 'walletProvisioningState'
    | 'currency'
    | 'settledBalanceNgwee'
    | 'heldBalanceNgwee'
    | 'availableBalanceNgwee'
    | 'walletUpdatedAt'
    | 'lastWalletActivityAt'
  >
): AdminBusinessWalletDirectoryItem {
  return {
    ...identity,
    walletProvisioningState: 'unavailable',
    currency: null,
    settledBalanceNgwee: null,
    heldBalanceNgwee: null,
    availableBalanceNgwee: null,
    walletUpdatedAt: null,
    lastWalletActivityAt: null,
  };
}

function financialFieldsAreNull(root: Record<string, unknown>): boolean {
  return (
    (root.currency === null || root.currency === undefined) &&
    (root.settledBalanceNgwee === null ||
      root.settledBalanceNgwee === undefined) &&
    (root.heldBalanceNgwee === null || root.heldBalanceNgwee === undefined) &&
    (root.availableBalanceNgwee === null ||
      root.availableBalanceNgwee === undefined) &&
    (root.walletUpdatedAt === null || root.walletUpdatedAt === undefined) &&
    (root.lastWalletActivityAt === null ||
      root.lastWalletActivityAt === undefined)
  );
}

function provisionedMoneyIsValid(root: Record<string, unknown>): boolean {
  if (root.currency !== 'ZMW') return false;
  if (
    !isNonNegativeSafeInteger(root.settledBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.heldBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.availableBalanceNgwee)
  ) {
    return false;
  }
  if (root.heldBalanceNgwee > root.settledBalanceNgwee) return false;
  return (
    root.availableBalanceNgwee ===
    root.settledBalanceNgwee - root.heldBalanceNgwee
  );
}

/**
 * Strict directory-row parser. Provisioned rows must carry genuine ngwee
 * balances, including zero. Missing wallets keep null balances.
 * Malformed provisioned money is fail-closed as unavailable.
 */
export function parseAdminBusinessWalletDirectoryItem(
  value: unknown
): AdminBusinessWalletDirectoryItem {
  const root = asRecord(value);
  if (!root) {
    throw invalid('Business wallet directory payload was malformed.');
  }

  const businessId = asTrimmedString(root.businessId);
  if (!businessId || !ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
    throw invalid('Business wallet directory requires a canonical Business ID.');
  }

  const name = asTrimmedString(root.name);
  if (!name) {
    throw invalid('Business wallet directory requires a Business name.');
  }

  const status = asTrimmedString(root.status);
  if (!isAdminBusinessListStatus(status)) {
    throw invalid('Business wallet directory status was invalid.');
  }

  const identity = {
    businessId,
    name,
    status,
    ownerPublicId: readNullableString(root.ownerPublicId),
    ownerName: readNullableString(root.ownerName),
  };

  const stateRaw = asTrimmedString(root.walletProvisioningState);
  if (!isWalletProvisioningState(stateRaw)) {
    return unavailableRow(identity);
  }

  if (stateRaw !== 'provisioned') {
    if (!financialFieldsAreNull(root)) {
      return unavailableRow(identity);
    }
    return {
      ...identity,
      walletProvisioningState: stateRaw,
      currency: null,
      settledBalanceNgwee: null,
      heldBalanceNgwee: null,
      availableBalanceNgwee: null,
      walletUpdatedAt: null,
      lastWalletActivityAt: null,
    };
  }

  if (!provisionedMoneyIsValid(root)) {
    return unavailableRow(identity);
  }

  return {
    ...identity,
    walletProvisioningState: 'provisioned',
    currency: 'ZMW',
    settledBalanceNgwee: root.settledBalanceNgwee as number,
    heldBalanceNgwee: root.heldBalanceNgwee as number,
    availableBalanceNgwee: root.availableBalanceNgwee as number,
    walletUpdatedAt: readNullableString(root.walletUpdatedAt),
    lastWalletActivityAt: readNullableString(root.lastWalletActivityAt),
  };
}

export function parseListAdminBusinessWalletsResponse(
  data: unknown
): ListAdminBusinessWalletsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.businesses)) {
    throw invalid('Invalid listAdminBusinessWallets response.');
  }
  if (
    root.nextPageToken !== null &&
    root.nextPageToken !== undefined &&
    typeof root.nextPageToken !== 'string'
  ) {
    throw invalid('Invalid listAdminBusinessWallets response.');
  }
  const nextRaw = root.nextPageToken;
  const nextPageToken =
    typeof nextRaw === 'string' && nextRaw.trim() !== ''
      ? nextRaw.trim()
      : null;

  return {
    businesses: root.businesses.map((row) =>
      parseAdminBusinessWalletDirectoryItem(row)
    ),
    nextPageToken,
  };
}

export function adminBusinessWalletDirectoryErrorMessage(
  kind: AdminBusinessesError['kind']
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Business wallets.';
    case 'permission':
      return 'This account is not authorised to view Business wallets.';
    case 'not_found':
      return 'Business not found.';
    case 'failed_precondition':
      return 'Business wallet directory cannot be loaded in the current state.';
    case 'invalid_argument':
      return 'Invalid Business wallet request.';
    case 'aborted':
      return 'Business wallet directory changed while loading. Please try again.';
    case 'service_unavailable':
      return 'Business wallets are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Business wallets right now.';
  }
}

export function mapAdminBusinessWalletDirectoryError(
  err: unknown
): AdminBusinessesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminBusinessesError).message === 'string'
  ) {
    return err as AdminBusinessesError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminBusinessWalletDirectoryErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminBusinessWalletDirectoryErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminBusinessWalletDirectoryErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminBusinessWalletDirectoryErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message: adminBusinessWalletDirectoryErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'aborted') {
    return {
      kind: 'aborted',
      message: adminBusinessWalletDirectoryErrorMessage('aborted'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'internal'
  ) {
    return {
      kind: 'service_unavailable',
      message: adminBusinessWalletDirectoryErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }
  return {
    kind: 'unknown',
    message: adminBusinessWalletDirectoryErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}
