import { formatAdminBusinessWalletNgweeAsZmw } from './adminBusinesses';
import type {
  BusinessWalletLedgerEntry,
  BusinessWalletLedgerError,
  BusinessWalletLedgerErrorKind,
  BusinessWalletLedgerHistoryCompleteness,
  BusinessWalletLedgerListFilters,
  BusinessWalletLedgerProvisioningState,
  BusinessWalletLedgerRole,
  BusinessWalletLedgerStatus,
  ListBusinessWalletLedgerResponse,
  SupportedBusinessWalletLedgerEntry,
  UnsupportedBusinessWalletLedgerEntry,
} from '../types/businessWalletLedger';
import {
  BUSINESS_WALLET_LEDGER_BUSINESS_ID_PATTERN,
  BUSINESS_WALLET_LEDGER_HISTORY_COMPLETENESS,
  BUSINESS_WALLET_LEDGER_PROVISIONING_STATES,
  BUSINESS_WALLET_LEDGER_RESPONSE_KEYS,
  BUSINESS_WALLET_LEDGER_STATUSES,
  DEFAULT_BUSINESS_WALLET_LEDGER_PAGE_SIZE,
  MAX_BUSINESS_WALLET_LEDGER_PAGE_SIZE,
  MAX_MANUAL_BUSINESS_CREDIT_NGWEE,
  SUPPORTED_BUSINESS_WALLET_LEDGER_ENTRY_KEYS,
  UNSUPPORTED_BUSINESS_WALLET_LEDGER_ENTRY_KEYS,
} from '../types/businessWalletLedger';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SENSITIVE_FIELD_NAMES = [
  'adminUid',
  'authUid',
  'actorId',
  'userId',
  'walletId',
  'idempotencyKey',
  'fingerprint',
  'receipt',
  'internalReceipt',
  'audit',
] as const;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function malformed(message: string): never {
  throw {
    kind: 'service_unavailable',
    message,
  } satisfies BusinessWalletLedgerError;
}

function hasOnlyExpectedKeys(
  record: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = []
): boolean {
  const allowed = new Set([...required, ...optional]);
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) return false;
  }
  return required.every((key) =>
    Object.prototype.hasOwnProperty.call(record, key)
  );
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveManualCreditNgwee(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= MAX_MANUAL_BUSINESS_CREDIT_NGWEE
  );
}

function isProvisioningState(
  value: unknown
): value is BusinessWalletLedgerProvisioningState {
  return (
    typeof value === 'string' &&
    (BUSINESS_WALLET_LEDGER_PROVISIONING_STATES as readonly string[]).includes(
      value
    )
  );
}

function isLedgerStatus(value: unknown): value is BusinessWalletLedgerStatus {
  return (
    typeof value === 'string' &&
    (BUSINESS_WALLET_LEDGER_STATUSES as readonly string[]).includes(value)
  );
}

function isHistoryCompleteness(
  value: unknown
): value is BusinessWalletLedgerHistoryCompleteness {
  return (
    typeof value === 'string' &&
    (BUSINESS_WALLET_LEDGER_HISTORY_COMPLETENESS as readonly string[]).includes(
      value
    )
  );
}

function containsSensitiveField(record: Record<string, unknown>): boolean {
  return SENSITIVE_FIELD_NAMES.some((key) =>
    Object.prototype.hasOwnProperty.call(record, key)
  );
}

export function isCanonicalBusinessWalletLedgerBusinessId(
  value: unknown
): value is string {
  return (
    typeof value === 'string' &&
    BUSINESS_WALLET_LEDGER_BUSINESS_ID_PATTERN.test(value.trim())
  );
}

export function isValidCivilDate(value: string): boolean {
  if (!CIVIL_DATE_PATTERN.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function parseOptionalLedgerCivilDate(
  value: unknown,
  fieldName: 'fromDate' | 'toDate'
): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw {
      kind: 'invalid_argument',
      message: `${fieldName} must be YYYY-MM-DD.`,
    } satisfies BusinessWalletLedgerError;
  }
  const date = value.trim();
  if (!isValidCivilDate(date)) {
    throw {
      kind: 'invalid_argument',
      message: `${fieldName} must be a valid calendar date.`,
    } satisfies BusinessWalletLedgerError;
  }
  return date;
}

export function validateLedgerDateRange(
  fromDate: string | null,
  toDate: string | null
): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'From Date must be on or before To Date.',
    } satisfies BusinessWalletLedgerError;
  }
}

function parseCreatedAt(value: unknown, allowNull: boolean): string | null {
  if (value === null) {
    if (allowNull) return null;
    malformed('Ledger entry timestamp was invalid.');
  }
  if (typeof value !== 'string' || value.trim() === '') {
    malformed('Ledger entry timestamp was invalid.');
  }
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    malformed('Ledger entry timestamp was invalid.');
  }
  return value;
}

function parseSupportedEntry(
  root: Record<string, unknown>,
  includeReason: boolean
): SupportedBusinessWalletLedgerEntry {
  const optional = includeReason ? (['reason'] as const) : [];
  if (
    !hasOnlyExpectedKeys(
      root,
      SUPPORTED_BUSINESS_WALLET_LEDGER_ENTRY_KEYS,
      optional
    ) ||
    containsSensitiveField(root)
  ) {
    malformed('Ledger entry payload was malformed.');
  }
  if (typeof root.entryId !== 'string' || root.entryId.trim() === '') {
    malformed('Ledger entry reference was invalid.');
  }
  if (root.type !== 'manual_credit' || root.direction !== 'credit') {
    malformed('Ledger entry type was invalid.');
  }
  if (!isPositiveManualCreditNgwee(root.amountNgwee)) {
    malformed('Ledger entry amount was invalid.');
  }
  const createdAt = parseCreatedAt(root.createdAt, false);
  if (
    !isNonNegativeSafeInteger(root.settledBalanceNgweeAfter) ||
    !isNonNegativeSafeInteger(root.heldBalanceNgweeAfter) ||
    !isNonNegativeSafeInteger(root.availableBalanceNgweeAfter)
  ) {
    malformed('Ledger entry balances were invalid.');
  }
  const settled = root.settledBalanceNgweeAfter;
  const held = root.heldBalanceNgweeAfter;
  const available = root.availableBalanceNgweeAfter;
  const amount = root.amountNgwee;
  if (held > settled || available !== settled - held) {
    malformed('Ledger entry available balance was inconsistent.');
  }
  if (settled < amount || available < amount) {
    malformed('Ledger entry credit invariants were invalid.');
  }

  const entry: SupportedBusinessWalletLedgerEntry = {
    entryId: root.entryId.trim(),
    type: 'manual_credit',
    direction: 'credit',
    amountNgwee: amount,
    createdAt: createdAt as string,
    settledBalanceNgweeAfter: settled,
    heldBalanceNgweeAfter: held,
    availableBalanceNgweeAfter: available,
  };

  if (includeReason && Object.prototype.hasOwnProperty.call(root, 'reason')) {
    if (typeof root.reason !== 'string') {
      malformed('Ledger entry reason was invalid.');
    }
    const reason = root.reason.trim();
    if (reason === '' || reason.length > 200) {
      malformed('Ledger entry reason was invalid.');
    }
    entry.reason = reason;
  }
  return entry;
}

function parseUnsupportedEntry(
  root: Record<string, unknown>
): UnsupportedBusinessWalletLedgerEntry {
  if (
    !hasOnlyExpectedKeys(root, UNSUPPORTED_BUSINESS_WALLET_LEDGER_ENTRY_KEYS) ||
    containsSensitiveField(root) ||
    Object.prototype.hasOwnProperty.call(root, 'reason')
  ) {
    malformed('Unsupported ledger entry payload was malformed.');
  }
  if (typeof root.entryId !== 'string' || root.entryId.trim() === '') {
    malformed('Ledger entry reference was invalid.');
  }
  if (
    root.type !== 'unsupported' ||
    root.direction !== null ||
    root.amountNgwee !== null ||
    root.settledBalanceNgweeAfter !== null ||
    root.heldBalanceNgweeAfter !== null ||
    root.availableBalanceNgweeAfter !== null
  ) {
    malformed('Unsupported ledger entry serialization was invalid.');
  }
  return {
    entryId: root.entryId.trim(),
    type: 'unsupported',
    direction: null,
    amountNgwee: null,
    createdAt: parseCreatedAt(root.createdAt, true),
    settledBalanceNgweeAfter: null,
    heldBalanceNgweeAfter: null,
    availableBalanceNgweeAfter: null,
  };
}

export function parseBusinessWalletLedgerEntry(
  value: unknown,
  includeReason: boolean
): BusinessWalletLedgerEntry {
  const root = asRecord(value);
  if (!root) {
    malformed('Ledger entry payload was malformed.');
  }
  if (root.type === 'unsupported') {
    return parseUnsupportedEntry(root);
  }
  return parseSupportedEntry(root, includeReason);
}

export function parseListBusinessWalletLedgerResponse(
  data: unknown,
  options: {
    expectedBusinessId: string;
    role: BusinessWalletLedgerRole;
  }
): ListBusinessWalletLedgerResponse {
  const root = asRecord(data);
  if (!root || containsSensitiveField(root)) {
    malformed('Empty or invalid ledger response.');
  }
  if (!hasOnlyExpectedKeys(root, BUSINESS_WALLET_LEDGER_RESPONSE_KEYS)) {
    malformed('Ledger response contained unexpected fields.');
  }
  if (!isCanonicalBusinessWalletLedgerBusinessId(root.businessId)) {
    malformed('Ledger response Business ID was invalid.');
  }
  if (root.businessId.trim() !== options.expectedBusinessId.trim()) {
    throw {
      kind: 'permission',
      message: 'Ledger response did not match the authorised Business.',
    } satisfies BusinessWalletLedgerError;
  }
  if (!isProvisioningState(root.walletProvisioningState)) {
    malformed('Ledger wallet provisioning state was invalid.');
  }
  if (!isLedgerStatus(root.ledgerStatus)) {
    malformed('Ledger status was invalid.');
  }
  if (!isHistoryCompleteness(root.historyCompleteness)) {
    malformed('Ledger history completeness was invalid.');
  }
  if (root.currency !== 'ZMW') {
    malformed('Ledger currency was invalid.');
  }
  if (!Array.isArray(root.entries)) {
    malformed('Ledger entries were invalid.');
  }
  if (
    root.nextPageToken !== null &&
    (typeof root.nextPageToken !== 'string' || root.nextPageToken.trim() === '')
  ) {
    malformed('Ledger pagination token was invalid.');
  }

  const includeReason = options.role === 'super_admin';
  const entries = root.entries.map((entry) =>
    parseBusinessWalletLedgerEntry(entry, includeReason)
  );
  const seen = new Set<string>();
  for (const entry of entries) {
    if (seen.has(entry.entryId)) {
      malformed('Ledger response contained duplicate entries.');
    }
    seen.add(entry.entryId);
  }

  return {
    businessId: root.businessId.trim(),
    walletProvisioningState: root.walletProvisioningState,
    ledgerStatus: root.ledgerStatus,
    historyCompleteness: root.historyCompleteness,
    currency: 'ZMW',
    entries,
    nextPageToken:
      typeof root.nextPageToken === 'string' ? root.nextPageToken : null,
  };
}

export function buildBusinessWalletLedgerListPayload(
  filters: BusinessWalletLedgerListFilters,
  businessId?: string
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (businessId !== undefined) {
    if (!isCanonicalBusinessWalletLedgerBusinessId(businessId)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies BusinessWalletLedgerError;
    }
    payload.businessId = businessId.trim();
  }
  const fromDate = parseOptionalLedgerCivilDate(filters.fromDate, 'fromDate');
  const toDate = parseOptionalLedgerCivilDate(filters.toDate, 'toDate');
  validateLedgerDateRange(fromDate, toDate);
  if (fromDate) payload.fromDate = fromDate;
  if (toDate) payload.toDate = toDate;

  const pageSize =
    filters.pageSize ?? DEFAULT_BUSINESS_WALLET_LEDGER_PAGE_SIZE;
  if (
    typeof pageSize !== 'number' ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > MAX_BUSINESS_WALLET_LEDGER_PAGE_SIZE
  ) {
    throw {
      kind: 'invalid_argument',
      message: `pageSize must be an integer from 1 to ${MAX_BUSINESS_WALLET_LEDGER_PAGE_SIZE}.`,
    } satisfies BusinessWalletLedgerError;
  }
  payload.pageSize = pageSize;

  if (filters.pageToken !== undefined && filters.pageToken !== null) {
    if (typeof filters.pageToken !== 'string' || filters.pageToken.trim() === '') {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid pageToken.',
      } satisfies BusinessWalletLedgerError;
    }
    payload.pageToken = filters.pageToken;
  }
  return payload;
}

export function formatBusinessWalletLedgerNgweeAsZmw(ngwee: number): string {
  return formatAdminBusinessWalletNgweeAsZmw(ngwee);
}

export function formatBusinessWalletLedgerDateTime(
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

export function businessWalletLedgerErrorMessage(
  kind: BusinessWalletLedgerErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in again to view the Wallet Ledger.';
    case 'permission':
      return 'This account is not authorised to view the Wallet Ledger.';
    case 'not_found':
      return 'The selected Business was not found.';
    case 'invalid_argument':
      return 'Invalid Wallet Ledger request.';
    case 'failed_precondition':
      return 'Wallet Ledger cannot be loaded in its current state.';
    case 'service_unavailable':
      return 'Transaction history unavailable';
    default:
      return 'Unable to load the Wallet Ledger right now.';
  }
}

export function mapBusinessWalletLedgerError(
  err: unknown
): BusinessWalletLedgerError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessWalletLedgerError).message === 'string'
  ) {
    return err as BusinessWalletLedgerError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const normalized = code.replace(/^functions\//, '');
  const rawMessage =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: businessWalletLedgerErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'permission-denied' || normalized === 'permission_denied') {
    return {
      kind: 'permission',
      message: businessWalletLedgerErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'not_found',
      message: businessWalletLedgerErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message: businessWalletLedgerErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessWalletLedgerErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|offline|failed to fetch/i.test(rawMessage)
  ) {
    return {
      kind: 'service_unavailable',
      message: businessWalletLedgerErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }
  return {
    kind: 'unknown',
    message: businessWalletLedgerErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function isBusinessWalletLedgerAuthFailure(
  err: BusinessWalletLedgerError
): boolean {
  return err.kind === 'unauthenticated' || err.kind === 'permission';
}

export function isInvalidLedgerPageTokenError(
  err: BusinessWalletLedgerError
): boolean {
  return err.kind === 'invalid_argument';
}
