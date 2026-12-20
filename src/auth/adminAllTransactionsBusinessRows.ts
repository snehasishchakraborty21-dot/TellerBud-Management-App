import type {
  AdminAllTransactionsBusinessRow,
  AdminAllTransactionsSource,
  AdminAllTxnAmountMetric,
  AdminAllTxnBusinessStatus,
  AdminAllTxnCountMetric,
  AdminAllTxnRequestType,
  AdminAllTxnRowsError,
  AdminAllTxnRowsErrorKind,
  AdminAllTxnWalkInType,
  ListAdminAllTransactionsBusinessRowsInput,
  ListAdminAllTransactionsBusinessRowsResponse,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
  ADMIN_ALL_TXN_TIME_ZONE,
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_ALL_TXN_SCAN_DEADLINE_MS,
  DEFAULT_ADMIN_ALL_TXN_PAGE_SIZE,
  MAX_ADMIN_ALL_TXN_DATE_RANGE_DAYS,
  MAX_ADMIN_ALL_TXN_PAGE_SIZE,
  MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_BUSINESS,
  MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_REQUEST,
} from '../types/adminAllTransactionsBusinessRows';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT_PATTERN = /^\d+\.\d{2}$/;

const RESPONSE_KEYS = new Set([
  'source',
  'fromDate',
  'toDate',
  'timeZone',
  'dateField',
  'amountField',
  'amountNote',
  'transactionType',
  'requestType',
  'status',
  'pageSize',
  'directoryOrder',
  'scanDocumentLimitPerBusiness',
  'scanDocumentLimitPerRequest',
  'scanDeadlineMs',
  'agentsOnline',
  'mixedTransactionCount',
  'mixedTransactionValue',
  'pendingOrProcessing',
  'failedOrCancelled',
  'lastActivity',
  'businesses',
  'nextPageToken',
]);

const ROW_KEYS = new Set([
  'businessId',
  'name',
  'status',
  'ownerPublicId',
  'ownerName',
  'ownerEmail',
  'registeredAgentCount',
  'agentsOnline',
  'sourceCountKind',
  'sourceCount',
  'sourceAmount',
  'excludedUnmappableCount',
  'mixedTransactionCount',
  'mixedTransactionValue',
  'pendingOrProcessing',
  'failedOrCancelled',
  'lastActivity',
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function invalid(message: string): AdminAllTxnRowsError {
  return { kind: 'invalid_argument', message };
}

function rejectUnexpectedKeys(
  record: Record<string, unknown>,
  allowed: Set<string>,
  label: string
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      throw invalid(`Unexpected ${label} field ${key}.`);
    }
  }
}

export function isAdminAllTransactionsSource(
  value: unknown
): value is AdminAllTransactionsSource {
  return (
    value === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP ||
    value === ADMIN_ALL_TXN_SOURCE_WALK_IN ||
    value === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
    value === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT
  );
}

export function resolveAdminAllTransactionsSource(
  value: string
): AdminAllTransactionsSource {
  if (value === 'recordedWalkIn' || value === 'walk_in') {
    return ADMIN_ALL_TXN_SOURCE_WALK_IN;
  }
  if (value === 'completedPeerCashFloat' || value === 'peer_liquidity') {
    return ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT;
  }
  if (value === 'completedOwnerCashFloat' || value === 'owner_cash_float') {
    return ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT;
  }
  return ADMIN_ALL_TXN_SOURCE_CASH_PICKUP;
}

export function adminAllTxnSourceQueryValue(
  source: AdminAllTransactionsSource
): string {
  switch (source) {
    case ADMIN_ALL_TXN_SOURCE_WALK_IN:
      return 'walk_in';
    case ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT:
      return 'peer_liquidity';
    case ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT:
      return 'owner_cash_float';
    default:
      return 'cash_pickup';
  }
}

export function parseAdminAllTxnWalkInType(
  value: string | null | undefined
): AdminAllTxnWalkInType | null {
  if (value === 'deposit' || value === 'withdrawal' || value === 'purchase') {
    return value;
  }
  return null;
}

export function parseAdminAllTxnRequestType(
  value: string | null | undefined
): AdminAllTxnRequestType | null {
  if (value === 'cash' || value === 'float') return value;
  return null;
}

export function buildAdminAllTransactionsSearch(input: {
  source: AdminAllTransactionsSource;
  businessId?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
  transactionType?: AdminAllTxnWalkInType | null;
  requestType?: AdminAllTxnRequestType | null;
}): string {
  const params = new URLSearchParams();
  params.set('source', adminAllTxnSourceQueryValue(input.source));
  const businessId = (input.businessId || '').trim();
  if (businessId) params.set('businessId', businessId);
  const fromDate = (input.fromDate || '').trim();
  const toDate = (input.toDate || '').trim();
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  if (
    input.source === ADMIN_ALL_TXN_SOURCE_WALK_IN &&
    input.transactionType
  ) {
    params.set('transactionType', input.transactionType);
  }
  if (
    (input.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
      input.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
    input.requestType
  ) {
    params.set('requestType', input.requestType);
  }
  return params.toString();
}

export function resolveAdminAllTxnDetailBackHref(
  searchParams: URLSearchParams,
  fallback: string,
  source: AdminAllTransactionsSource
): string {
  const businessId = (searchParams.get('businessId') || '').trim();
  const fromDate = (searchParams.get('fromDate') || '').trim();
  const toDate = (searchParams.get('toDate') || '').trim();
  if (
    !ADMIN_BUSINESS_ID_PATTERN.test(businessId) ||
    !canListAdminAllTransactionsBusinessRows({ fromDate, toDate })
  ) {
    return fallback;
  }
  const query = buildAdminAllTransactionsSearch({
    source,
    businessId,
    fromDate,
    toDate,
    transactionType: parseAdminAllTxnWalkInType(
      searchParams.get('transactionType')
    ),
    requestType: parseAdminAllTxnRequestType(searchParams.get('requestType')),
  });
  return `/super-admin/transactions/all?${query}`;
}

export function buildAdminLiveMonitorDetailSearch(input: {
  businessId: string;
  sourceQuery: string;
  fromDate?: string;
  toDate?: string;
  transactionType?: string | null;
  requestType?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set('businessId', input.businessId);
  params.set('source', input.sourceQuery);
  const fromDate = (input.fromDate || '').trim();
  const toDate = (input.toDate || '').trim();
  if (fromDate && toDate) {
    params.set('fromDate', fromDate);
    params.set('toDate', toDate);
  }
  if (input.transactionType) params.set('transactionType', input.transactionType);
  if (input.requestType) params.set('requestType', input.requestType);
  return params.toString();
}

export function isValidCivilDate(value: string): boolean {
  if (!CIVIL_DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function inclusiveCivilDaySpan(fromDate: string, toDate: string): number {
  const start = Date.parse(`${fromDate}T00:00:00Z`);
  const end = Date.parse(`${toDate}T00:00:00Z`);
  return Math.floor((end - start) / 86_400_000) + 1;
}

export function canListAdminAllTransactionsBusinessRows(input: {
  fromDate: string;
  toDate: string;
}): boolean {
  const fromDate = input.fromDate.trim();
  const toDate = input.toDate.trim();
  if (!isValidCivilDate(fromDate) || !isValidCivilDate(toDate)) return false;
  if (fromDate > toDate) return false;
  return inclusiveCivilDaySpan(fromDate, toDate) <= MAX_ADMIN_ALL_TXN_DATE_RANGE_DAYS;
}

export function adminAllTxnRowsErrorMessage(
  kind: AdminAllTxnRowsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Super Admin to view All Transactions.';
    case 'permission':
      return 'This account is not authorised to view All Transactions.';
    case 'invalid_argument':
      return 'Invalid All Transactions listing request.';
    case 'service_unavailable':
      return 'All Transactions is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load All Transactions right now. Please try again.';
  }
}

export function mapAdminAllTxnRowsError(err: unknown): AdminAllTxnRowsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminAllTxnRowsError).message === 'string'
  ) {
    return err as AdminAllTxnRowsError;
  }
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const normalized = code.replace(/^functions\//, '');
  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminAllTxnRowsErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'permission-denied' || /permission-denied/i.test(code)) {
    return {
      kind: 'permission',
      message: adminAllTxnRowsErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument' || /invalid-argument/i.test(code)) {
    return {
      kind: 'invalid_argument',
      message: adminAllTxnRowsErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /unavailable|deadline-exceeded|timeout/i.test(code)
  ) {
    return {
      kind: 'service_unavailable',
      message: adminAllTxnRowsErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }
  return {
    kind: 'unknown',
    message: adminAllTxnRowsErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseCountMetric(value: unknown, label: string): AdminAllTxnCountMetric {
  const record = asRecord(value);
  if (!record) throw invalid(`Invalid ${label}.`);
  if (record.state === 'complete') {
    if (
      typeof record.count !== 'number' ||
      !Number.isInteger(record.count) ||
      record.count < 0
    ) {
      throw invalid(`Invalid ${label} count.`);
    }
    return { state: 'complete', count: record.count };
  }
  if (record.state === 'unavailable') {
    const reason = asTrimmedString(record.reason);
    if (!reason) throw invalid(`Invalid ${label} unavailable reason.`);
    return { state: 'unavailable', reason };
  }
  throw invalid(`Invalid ${label} state.`);
}

function parseAmountMetric(value: unknown, label: string): AdminAllTxnAmountMetric {
  const record = asRecord(value);
  if (!record) throw invalid(`Invalid ${label}.`);
  if (record.state === 'complete') {
    if (
      typeof record.amountNgwee !== 'number' ||
      !Number.isSafeInteger(record.amountNgwee) ||
      record.amountNgwee < 0
    ) {
      throw invalid(`Invalid ${label} amountNgwee.`);
    }
    const amount = asTrimmedString(record.amount);
    if (!AMOUNT_PATTERN.test(amount) || record.currency !== 'ZMW') {
      throw invalid(`Invalid ${label} amount.`);
    }
    if (amount !== (record.amountNgwee / 100).toFixed(2)) {
      throw invalid(`${label} amount does not match ngwee.`);
    }
    return {
      state: 'complete',
      amountNgwee: record.amountNgwee,
      amount,
      currency: 'ZMW',
    };
  }
  if (record.state === 'unavailable') {
    const reason = asTrimmedString(record.reason);
    if (!reason) throw invalid(`Invalid ${label} unavailable reason.`);
    return { state: 'unavailable', reason };
  }
  throw invalid(`Invalid ${label} state.`);
}

function parseNullableString(value: unknown, label: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw invalid(`Invalid ${label}.`);
  const trimmed = value.trim();
  return trimmed || null;
}

function parseRow(
  value: unknown,
  source: AdminAllTransactionsSource
): AdminAllTransactionsBusinessRow {
  const record = asRecord(value);
  if (!record) throw invalid('Invalid Business row.');
  rejectUnexpectedKeys(record, ROW_KEYS, 'row');
  const businessId = asTrimmedString(record.businessId);
  if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
    throw invalid('Row businessId must be a canonical TB-BIZ-###### id.');
  }
  const name = asTrimmedString(record.name);
  if (!name) throw invalid('Row Business name is required.');
  const status = asTrimmedString(record.status);
  if (!status) throw invalid('Row Business status is required.');
  const expectedKind =
    source === ADMIN_ALL_TXN_SOURCE_WALK_IN ? 'recorded' : 'completed';
  if (record.sourceCountKind !== expectedKind) {
    throw invalid('Row sourceCountKind does not match the selected source.');
  }
  const excludedRaw = record.excludedUnmappableCount;
  let excludedUnmappableCount: number | null;
  if (excludedRaw === null) {
    excludedUnmappableCount = null;
  } else if (
    typeof excludedRaw === 'number' &&
    Number.isInteger(excludedRaw) &&
    excludedRaw >= 0
  ) {
    excludedUnmappableCount = excludedRaw;
  } else {
    throw invalid('excludedUnmappableCount must be a number or null.');
  }
  const lastActivity = asRecord(record.lastActivity);
  if (!lastActivity || lastActivity.state !== 'unavailable') {
    throw invalid('Row lastActivity must remain unavailable.');
  }
  return {
    businessId,
    name,
    status,
    ownerPublicId: parseNullableString(record.ownerPublicId, 'ownerPublicId'),
    ownerName: parseNullableString(record.ownerName, 'ownerName'),
    ownerEmail: parseNullableString(record.ownerEmail, 'ownerEmail'),
    registeredAgentCount: parseCountMetric(
      record.registeredAgentCount,
      'registeredAgentCount'
    ),
    agentsOnline: parseCountMetric(record.agentsOnline, 'agentsOnline'),
    sourceCountKind: expectedKind,
    sourceCount: parseCountMetric(record.sourceCount, 'sourceCount'),
    sourceAmount: parseAmountMetric(record.sourceAmount, 'sourceAmount'),
    excludedUnmappableCount,
    mixedTransactionCount: parseCountMetric(
      record.mixedTransactionCount,
      'mixedTransactionCount'
    ),
    mixedTransactionValue: parseAmountMetric(
      record.mixedTransactionValue,
      'mixedTransactionValue'
    ),
    pendingOrProcessing: parseCountMetric(
      record.pendingOrProcessing,
      'pendingOrProcessing'
    ),
    failedOrCancelled: parseCountMetric(
      record.failedOrCancelled,
      'failedOrCancelled'
    ),
    lastActivity: {
      state: 'unavailable',
      reason: asTrimmedString(lastActivity.reason) || 'unavailable',
    },
  };
}

export function parseListAdminAllTransactionsBusinessRowsResponse(
  data: unknown,
  expected: ListAdminAllTransactionsBusinessRowsInput
): ListAdminAllTransactionsBusinessRowsResponse {
  const root = asRecord(data);
  if (!root) {
    throw invalid('Invalid listAdminAllTransactionsBusinessRows response.');
  }
  rejectUnexpectedKeys(root, RESPONSE_KEYS, 'response');
  if (!isAdminAllTransactionsSource(root.source) || root.source !== expected.source) {
    throw invalid('Listing source does not match the request.');
  }
  const fromDate = asTrimmedString(root.fromDate);
  const toDate = asTrimmedString(root.toDate);
  if (fromDate !== expected.fromDate.trim() || toDate !== expected.toDate.trim()) {
    throw invalid('Listing dates do not match the request.');
  }
  if (root.timeZone !== ADMIN_ALL_TXN_TIME_ZONE) {
    throw invalid('Listing timeZone must be Africa/Lusaka.');
  }
  const dateField =
    expected.source === ADMIN_ALL_TXN_SOURCE_WALK_IN
      ? 'recordedAtIso'
      : 'completedAtIso';
  if (root.dateField !== dateField) {
    throw invalid('Listing dateField does not match the source.');
  }
  const amountField =
    expected.source === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
      ? 'reservationAmountNgwee'
      : 'amountNgwee';
  if (root.amountField !== amountField) {
    throw invalid('Listing amountField does not match the source.');
  }
  const amountNote = asTrimmedString(root.amountNote);
  if (!amountNote) throw invalid('Listing amountNote is required.');

  const expectedTransactionType =
    expected.source === ADMIN_ALL_TXN_SOURCE_WALK_IN
      ? expected.transactionType ?? null
      : null;
  const expectedRequestType =
    expected.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
    expected.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT
      ? expected.requestType ?? null
      : null;
  if ((root.transactionType ?? null) !== expectedTransactionType) {
    throw invalid('Listing transactionType does not match the request.');
  }
  if ((root.requestType ?? null) !== expectedRequestType) {
    throw invalid('Listing requestType does not match the request.');
  }
  const expectedStatus = expected.status ?? null;
  if ((root.status ?? null) !== expectedStatus) {
    throw invalid('Listing status does not match the request.');
  }
  const pageSize = expected.pageSize ?? DEFAULT_ADMIN_ALL_TXN_PAGE_SIZE;
  if (root.pageSize !== pageSize) {
    throw invalid('Listing pageSize does not match the request.');
  }
  if (root.directoryOrder !== 'activatedAtIsoDescBusinessIdDesc') {
    throw invalid('Listing directoryOrder is invalid.');
  }
  if (
    root.scanDocumentLimitPerBusiness !==
      MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_BUSINESS ||
    root.scanDocumentLimitPerRequest !==
      MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_REQUEST ||
    root.scanDeadlineMs !== ADMIN_ALL_TXN_SCAN_DEADLINE_MS
  ) {
    throw invalid('Listing scan bounds are invalid.');
  }
  if (!Array.isArray(root.businesses)) {
    throw invalid('Listing businesses must be an array.');
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  return {
    source: expected.source,
    fromDate,
    toDate,
    timeZone: ADMIN_ALL_TXN_TIME_ZONE,
    dateField,
    amountField,
    amountNote,
    transactionType: expectedTransactionType,
    requestType: expectedRequestType,
    status: expectedStatus,
    pageSize,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDocumentLimitPerBusiness: MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_BUSINESS,
    scanDocumentLimitPerRequest: MAX_ADMIN_ALL_TXN_SCAN_DOCUMENTS_PER_REQUEST,
    scanDeadlineMs: ADMIN_ALL_TXN_SCAN_DEADLINE_MS,
    agentsOnline: parseCountMetric(root.agentsOnline, 'agentsOnline'),
    mixedTransactionCount: parseCountMetric(
      root.mixedTransactionCount,
      'mixedTransactionCount'
    ),
    mixedTransactionValue: parseAmountMetric(
      root.mixedTransactionValue,
      'mixedTransactionValue'
    ),
    pendingOrProcessing: parseCountMetric(
      root.pendingOrProcessing,
      'pendingOrProcessing'
    ),
    failedOrCancelled: parseCountMetric(
      root.failedOrCancelled,
      'failedOrCancelled'
    ),
    lastActivity: {
      state: 'unavailable',
      reason:
        asTrimmedString(asRecord(root.lastActivity)?.reason) || 'unavailable',
    },
    businesses: root.businesses.map((row) => parseRow(row, expected.source)),
    nextPageToken,
  };
}

export function clampAdminAllTxnPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_ALL_TXN_PAGE_SIZE, 1),
    MAX_ADMIN_ALL_TXN_PAGE_SIZE
  );
}
