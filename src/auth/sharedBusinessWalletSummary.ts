import { formatAdminBusinessWalletNgweeAsZmw } from './adminBusinesses';
import type {
  GetSharedBusinessWalletSummaryResponse,
  SharedBusinessWalletBalances,
  SharedBusinessWalletProvisioningState,
  SharedBusinessWalletSummaryError,
  SharedBusinessWalletSummaryErrorKind,
} from '../types/sharedBusinessWalletSummary';
import { SHARED_BUSINESS_WALLET_PROVISIONING_STATES } from '../types/sharedBusinessWalletSummary';

const WALLET_KEYS = [
  'currency',
  'settledBalanceNgwee',
  'heldBalanceNgwee',
  'availableBalanceNgwee',
] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isProvisioningState(
  value: unknown
): value is SharedBusinessWalletProvisioningState {
  return (
    typeof value === 'string' &&
    (SHARED_BUSINESS_WALLET_PROVISIONING_STATES as readonly string[]).includes(
      value
    )
  );
}

function malformed(message: string): never {
  throw {
    kind: 'service_unavailable',
    message,
  } satisfies SharedBusinessWalletSummaryError;
}

function hasOnlyExpectedKeys(
  record: Record<string, unknown>,
  expected: readonly string[]
): boolean {
  const keys = Object.keys(record);
  if (keys.length !== expected.length) return false;
  return expected.every((key) =>
    Object.prototype.hasOwnProperty.call(record, key)
  );
}

export function parseSharedBusinessWalletBalances(
  value: unknown
): SharedBusinessWalletBalances {
  const root = asRecord(value);
  if (!root || !hasOnlyExpectedKeys(root, WALLET_KEYS)) {
    malformed('Wallet summary payload was malformed.');
  }
  if (root.currency !== 'ZMW') {
    malformed('Wallet summary currency was invalid.');
  }
  if (
    !isNonNegativeSafeInteger(root.settledBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.heldBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.availableBalanceNgwee)
  ) {
    malformed('Wallet summary balances were invalid.');
  }
  if (root.heldBalanceNgwee > root.settledBalanceNgwee) {
    malformed('Wallet summary held balance exceeded settled balance.');
  }
  if (
    root.availableBalanceNgwee !==
    root.settledBalanceNgwee - root.heldBalanceNgwee
  ) {
    malformed('Wallet summary available balance was inconsistent.');
  }
  return {
    currency: 'ZMW',
    settledBalanceNgwee: root.settledBalanceNgwee,
    heldBalanceNgwee: root.heldBalanceNgwee,
    availableBalanceNgwee: root.availableBalanceNgwee,
  };
}

export function parseSharedBusinessWalletSummaryResponse(
  data: unknown
): GetSharedBusinessWalletSummaryResponse {
  const root = asRecord(data);
  if (!root) {
    malformed('Empty or invalid wallet summary response.');
  }
  if (
    !Object.prototype.hasOwnProperty.call(root, 'walletProvisioningState') ||
    !Object.prototype.hasOwnProperty.call(root, 'wallet')
  ) {
    malformed('Wallet summary response was missing required fields.');
  }
  if (!isProvisioningState(root.walletProvisioningState)) {
    malformed('Wallet summary response was missing walletProvisioningState.');
  }

  const walletProvisioningState = root.walletProvisioningState;
  if (walletProvisioningState === 'provisioned') {
    if (root.wallet === null || root.wallet === undefined) {
      malformed('Provisioned wallet summary was missing wallet balances.');
    }
    return {
      walletProvisioningState,
      wallet: parseSharedBusinessWalletBalances(root.wallet),
    };
  }

  if (root.wallet !== null) {
    malformed('Wallet summary payload mismatched provisioning state.');
  }
  return {
    walletProvisioningState,
    wallet: null,
  };
}

export function formatSharedBusinessWalletNgweeAsZmw(ngwee: number): string {
  return formatAdminBusinessWalletNgweeAsZmw(ngwee);
}

export function sharedBusinessWalletSummaryErrorMessage(
  kind: SharedBusinessWalletSummaryErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in again to view the Shared Global Wallet.';
    case 'permission':
      return 'This account is not authorised to view the Shared Global Wallet.';
    case 'invalid_argument':
      return 'Invalid wallet summary request.';
    case 'failed_precondition':
      return 'Wallet summary cannot be loaded in its current state.';
    case 'service_unavailable':
      return 'Wallet summary is temporarily unavailable.';
    default:
      return 'Unable to load the wallet summary right now.';
  }
}

export function mapSharedBusinessWalletSummaryError(
  err: unknown
): SharedBusinessWalletSummaryError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as SharedBusinessWalletSummaryError).message === 'string'
  ) {
    return err as SharedBusinessWalletSummaryError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: sharedBusinessWalletSummaryErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: sharedBusinessWalletSummaryErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message: sharedBusinessWalletSummaryErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: sharedBusinessWalletSummaryErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|offline|failed to fetch/i.test(
      err && typeof err === 'object' && 'message' in err
        ? String((err as { message?: string }).message || '')
        : ''
    )
  ) {
    return {
      kind: 'service_unavailable',
      message: sharedBusinessWalletSummaryErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }
  return {
    kind: 'unknown',
    message: sharedBusinessWalletSummaryErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function isSharedBusinessWalletAuthFailure(
  err: SharedBusinessWalletSummaryError
): boolean {
  return err.kind === 'unauthenticated' || err.kind === 'permission';
}
