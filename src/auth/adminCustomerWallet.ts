import type {
  AdminCustomerWalletActivityItem,
  AdminCustomerWalletActivityStatus,
  AdminCustomerWalletActivityType,
  AdminCustomerWalletError,
  AdminCustomerWalletErrorKind,
  AdminCustomerWalletProvisioningState,
  AdminCustomerWalletSummary,
  GetAdminCustomerWalletSummaryResponse,
  ListAdminCustomerWalletActivityResponse,
} from '../types/adminCustomerWallet';
import {
  ADMIN_CUSTOMER_WALLET_ACTIVITY_STATUSES,
  ADMIN_CUSTOMER_WALLET_ACTIVITY_TYPES,
  ADMIN_CUSTOMER_WALLET_PROVISIONING_STATES,
} from '../types/adminCustomerWallet';

const ZMW_AMOUNT = /^(?:0|[1-9]\d*)\.\d{2}$/;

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

export function adminCustomerWalletErrorMessage(
  kind: AdminCustomerWalletErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Customer wallets.';
    case 'permission':
      return 'This account is not authorised to view Customer wallets.';
    case 'not_found':
      return 'Customer not found.';
    case 'invalid_argument':
      return 'Invalid Customer wallet request.';
    case 'failed_precondition':
      return 'Customer wallet cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Customer wallet is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load the Customer wallet right now.';
  }
}

export function mapAdminCustomerWalletError(
  err: unknown
): AdminCustomerWalletError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminCustomerWalletError).message === 'string'
  ) {
    return err as AdminCustomerWalletError;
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
      message: adminCustomerWalletErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminCustomerWalletErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminCustomerWalletErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminCustomerWalletErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminCustomerWalletErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: adminCustomerWalletErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminCustomerWalletErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function isAdminCustomerWalletZmwAmount(value: unknown): value is string {
  return typeof value === 'string' && ZMW_AMOUNT.test(value);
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

function parseWalletSummary(value: unknown): AdminCustomerWalletSummary {
  const root = asRecord(value);
  if (!root || root.currency !== 'ZMW') {
    throw invalid('Invalid provisioned Customer wallet.');
  }
  if (
    !isAdminCustomerWalletZmwAmount(root.settledBalance) ||
    !isAdminCustomerWalletZmwAmount(root.heldAmount) ||
    !isAdminCustomerWalletZmwAmount(root.availableAmount)
  ) {
    throw invalid('Invalid provisioned Customer wallet balances.');
  }
  return {
    currency: 'ZMW',
    settledBalance: root.settledBalance,
    heldAmount: root.heldAmount,
    availableAmount: root.availableAmount,
  };
}

function malformedSummary(
  customerId: string
): GetAdminCustomerWalletSummaryResponse {
  return {
    customerId,
    walletProvisioningState: 'unavailable',
    wallet: null,
  };
}

/**
 * Parse getAdminCustomerWalletSummary.
 * Provisioned wallets must include genuine ZMW strings, including 0.00.
 * A claimed provisioned wallet with missing/malformed balances is unavailable.
 */
export function parseGetAdminCustomerWalletSummaryResponse(
  data: unknown,
  expectedCustomerId: string
): GetAdminCustomerWalletSummaryResponse {
  const root = asRecord(data);
  if (!root) {
    throw invalid('Invalid getAdminCustomerWalletSummary response.');
  }
  const customerId = asTrimmedString(root.customerId);
  if (!customerId || customerId !== expectedCustomerId) {
    throw invalid('Invalid getAdminCustomerWalletSummary customerId.');
  }

  let walletProvisioningState: AdminCustomerWalletProvisioningState;
  try {
    walletProvisioningState = readProvisioningState(
      root.walletProvisioningState
    );
  } catch {
    return malformedSummary(customerId);
  }

  if (walletProvisioningState !== 'provisioned') {
    if (root.wallet !== null && root.wallet !== undefined) {
      return malformedSummary(customerId);
    }
    return {
      customerId,
      walletProvisioningState,
      wallet: null,
    };
  }

  try {
    return {
      customerId,
      walletProvisioningState: 'provisioned',
      wallet: parseWalletSummary(root.wallet),
    };
  } catch {
    return malformedSummary(customerId);
  }
}

function readActivityType(value: unknown): AdminCustomerWalletActivityType {
  const raw = asTrimmedString(value);
  if (
    !(ADMIN_CUSTOMER_WALLET_ACTIVITY_TYPES as readonly string[]).includes(raw)
  ) {
    return 'unsupported';
  }
  return raw as AdminCustomerWalletActivityType;
}

function readOptionalZmw(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  return isAdminCustomerWalletZmwAmount(value) ? value : null;
}

export function parseAdminCustomerWalletActivityItem(
  value: unknown
): AdminCustomerWalletActivityItem {
  const root = asRecord(value);
  if (!root) {
    throw invalid('Invalid Customer wallet activity row.');
  }
  const entryId = asTrimmedString(root.entryId);
  if (!entryId) {
    throw invalid('Invalid Customer wallet activity entryId.');
  }

  const type = readActivityType(root.type);
  const createdAt = readNullableString(root.createdAt);

  if (type === 'unsupported') {
    return {
      entryId,
      type: 'unsupported',
      amount: null,
      createdAt,
      reference: null,
      settledBalanceAfter: null,
      heldAmountAfter: null,
      availableAmountAfter: null,
    };
  }

  if (!isAdminCustomerWalletZmwAmount(root.amount)) {
    return {
      entryId,
      type: 'unsupported',
      amount: null,
      createdAt,
      reference: null,
      settledBalanceAfter: null,
      heldAmountAfter: null,
      availableAmountAfter: null,
    };
  }

  return {
    entryId,
    type,
    amount: root.amount,
    createdAt,
    reference: readNullableString(root.reference),
    settledBalanceAfter: readOptionalZmw(root.settledBalanceAfter),
    heldAmountAfter: readOptionalZmw(root.heldAmountAfter),
    availableAmountAfter: readOptionalZmw(root.availableAmountAfter),
  };
}

function readActivityStatus(
  value: unknown
): AdminCustomerWalletActivityStatus {
  const raw = asTrimmedString(value);
  if (
    !(ADMIN_CUSTOMER_WALLET_ACTIVITY_STATUSES as readonly string[]).includes(raw)
  ) {
    throw invalid('Invalid activityStatus.');
  }
  return raw as AdminCustomerWalletActivityStatus;
}

export function parseListAdminCustomerWalletActivityResponse(
  data: unknown,
  expectedCustomerId: string
): ListAdminCustomerWalletActivityResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.entries)) {
    throw invalid('Invalid listAdminCustomerWalletActivity response.');
  }
  const customerId = asTrimmedString(root.customerId);
  if (!customerId || customerId !== expectedCustomerId) {
    throw invalid('Invalid listAdminCustomerWalletActivity customerId.');
  }
  if (typeof root.includesTestData !== 'boolean') {
    throw invalid('Invalid includesTestData.');
  }

  const nextRaw = root.nextPageToken;
  const nextPageToken =
    nextRaw === null || nextRaw === undefined
      ? null
      : typeof nextRaw === 'string' && nextRaw.trim() !== ''
        ? nextRaw.trim()
        : null;

  const entries = root.entries.map((row) =>
    parseAdminCustomerWalletActivityItem(row)
  );
  const reportedStatus = readActivityStatus(root.activityStatus);
  const pageHasUnsupported = entries.some((entry) => entry.type === 'unsupported');
  const pageHasTestData = entries.some(
    (entry) => entry.type === 'test_data' || entry.type === 'emulator_seed'
  );

  return {
    customerId,
    walletProvisioningState: readProvisioningState(
      root.walletProvisioningState
    ),
    activityStatus:
      reportedStatus === 'unsupported_wallet_activity' || pageHasUnsupported
        ? 'unsupported_wallet_activity'
        : 'ok',
    includesTestData: root.includesTestData || pageHasTestData,
    entries,
    nextPageToken,
  };
}

export function formatAdminCustomerWalletZmw(amount: string): string {
  if (!isAdminCustomerWalletZmwAmount(amount)) {
    return '—';
  }
  const [whole, fraction] = amount.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `ZMW ${grouped}.${fraction}`;
}

export function adminCustomerWalletActivityLabel(
  type: AdminCustomerWalletActivityType
): string {
  switch (type) {
    case 'hold_created':
      return 'Hold created';
    case 'hold_settled':
      return 'Hold settled';
    case 'hold_released':
      return 'Hold released';
    case 'manual_credit':
      return 'Manual credit';
    case 'test_data':
    case 'emulator_seed':
      return 'Test funding';
    default:
      return 'Unsupported activity';
  }
}

export function isAdminCustomerWalletTestFunding(
  type: AdminCustomerWalletActivityType
): boolean {
  return type === 'test_data' || type === 'emulator_seed';
}

export function formatAdminCustomerWalletZmwOrDash(
  amount: string | null | undefined
): string {
  return amount ? formatAdminCustomerWalletZmw(amount) : '—';
}

/** Listing amount without a currency prefix, for columns already labelled ZMW. */
export function formatAdminCustomerWalletListingAmount(
  amount: string | null | undefined
): string {
  if (!amount || !isAdminCustomerWalletZmwAmount(amount)) return '—';
  const [whole, fraction] = amount.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${grouped}.${fraction}`;
}

/**
 * Mobile and tablet directory cards have no currency column heading.
 * Show ZMW only when the backend returned a provisioned ZMW wallet and a
 * validated amount. Missing, unavailable, or unlabelled values stay an em dash.
 */
export function formatAdminCustomerWalletDirectoryCardAmount(
  provisioning: AdminCustomerWalletProvisioningState,
  currency: 'ZMW' | null,
  amount: string | null | undefined
): string {
  if (provisioning !== 'provisioned') return '—';
  if (currency !== 'ZMW') return '—';
  if (!amount || !isAdminCustomerWalletZmwAmount(amount)) return '—';
  return formatAdminCustomerWalletZmw(amount);
}

export function formatAdminCustomerWalletListingAmountOrDash(
  amount: string | null | undefined
): string {
  return formatAdminCustomerWalletListingAmount(amount);
}

export function formatAdminCustomerWalletTimestamp(
  iso: string | null | undefined
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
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

export function adminCustomerWalletProvisioningLabel(
  state: AdminCustomerWalletProvisioningState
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

/**
 * Credit column: ordinary manual credits only.
 * Test funding is not classified as a production manual credit.
 */
export function adminCustomerWalletActivityCredit(
  entry: Pick<AdminCustomerWalletActivityItem, 'type' | 'amount'>
): string | null {
  if (entry.amount === null) return null;
  if (entry.type === 'manual_credit') {
    return entry.amount;
  }
  return null;
}

/**
 * Debit column: hold settlement reduces settled funds.
 * Hold creation is not a settled debit.
 */
export function adminCustomerWalletActivityDebit(
  entry: Pick<AdminCustomerWalletActivityItem, 'type' | 'amount'>
): string | null {
  if (entry.amount === null) return null;
  if (entry.type === 'hold_settled') {
    return entry.amount;
  }
  return null;
}

export function adminCustomerWalletActivityHeldChange(
  entry: Pick<AdminCustomerWalletActivityItem, 'type' | 'amount'>
): string | null {
  if (entry.amount === null) return null;
  if (entry.type === 'hold_created') {
    return `+${formatAdminCustomerWalletListingAmount(entry.amount)}`;
  }
  if (entry.type === 'hold_settled' || entry.type === 'hold_released') {
    return `−${formatAdminCustomerWalletListingAmount(entry.amount)}`;
  }
  return null;
}

export function adminCustomerWalletActivityClassification(
  type: AdminCustomerWalletActivityType
): string {
  switch (type) {
    case 'manual_credit':
      return 'Credit';
    case 'hold_created':
      return 'Hold created';
    case 'hold_settled':
      return 'Debit';
    case 'hold_released':
      return 'Hold released';
    case 'test_data':
    case 'emulator_seed':
      return 'Test funding';
    default:
      return 'Unsupported';
  }
}

export function adminCustomerWalletActivityStatusLabel(
  type: AdminCustomerWalletActivityType
): string {
  if (type === 'unsupported') return 'Unsupported';
  if (isAdminCustomerWalletTestFunding(type)) return 'Test funding';
  return '—';
}

export function adminCustomerWalletDirectoryFailedPreconditionMessage(
  serverMessage: string
): string {
  if (/multiple customer records match/i.test(serverMessage)) {
    return 'This mobile number matches more than one customer record.';
  }
  return 'Customer wallet directory cannot be loaded in the current state.';
}
