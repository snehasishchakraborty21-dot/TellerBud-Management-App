import {
  canListAdminAllTransactionsBusinessRows,
  isAdminAllTransactionsSource,
  mapAdminAllTxnRowsError,
} from './adminAllTransactionsBusinessRows';
import type {
  AdminAllTransactionsSource,
  AdminAllTxnAmountMetric,
  AdminAllTxnBusinessStatus,
  AdminAllTxnCountMetric,
  AdminAllTxnRequestType,
  AdminAllTxnWalkInType,
} from '../types/adminAllTransactionsBusinessRows';
import {
  ADMIN_ALL_TXN_SOURCE_CASH_PICKUP,
  ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT,
  ADMIN_ALL_TXN_SOURCE_WALK_IN,
  ADMIN_ALL_TXN_TIME_ZONE,
} from '../types/adminAllTransactionsBusinessRows';
import type {
  AdminAllTxnKpiCountMetric,
  AdminAllTxnKpisError,
  GetAdminAllTransactionsBusinessKpisInput,
  GetAdminAllTransactionsBusinessKpisResponse,
} from '../types/adminAllTransactionsBusinessKpis';
import {
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_DATE_MEANING,
  ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_PEER_AMOUNT_NOTE,
  ADMIN_ALL_TXN_KPI_SCAN_DEADLINE_MS,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL,
  ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE,
  MAX_ADMIN_ALL_TXN_KPI_DIRECTORY_DOCUMENTS,
  MAX_ADMIN_ALL_TXN_KPI_MATCHING_DOCUMENTS,
  MAX_ADMIN_ALL_TXN_KPI_REQUEST_DOCUMENTS,
  MAX_ADMIN_ALL_TXN_KPI_SCAN_DOCUMENTS_PER_BUSINESS,
} from '../types/adminAllTransactionsBusinessKpis';

const AMOUNT_PATTERN = /^\d+\.\d{2}$/;

const RESPONSE_KEYS = new Set([
  'source',
  'fromDate',
  'toDate',
  'timeZone',
  'transactionType',
  'requestType',
  'status',
  'dateField',
  'dateMeaning',
  'countKind',
  'amountField',
  'amountLabel',
  'amountNote',
  'directoryOrder',
  'scanDirectoryDocumentLimit',
  'scanMatchingDocumentLimit',
  'scanDocumentLimitPerBusiness',
  'scanRequestDocumentLimit',
  'scanDeadlineMs',
  'eligibleBusinessCount',
  'sourceCount',
  'sourceAmount',
  'excludedUnmappableCount',
  'totalTransactions',
  'pendingOrProcessing',
  'failedOrCancelled',
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function invalid(message: string): AdminAllTxnKpisError {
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

export function canGetAdminAllTransactionsBusinessKpis(input: {
  fromDate: string;
  toDate: string;
}): boolean {
  return canListAdminAllTransactionsBusinessRows(input);
}

export function adminAllTxnKpiAmountLabel(
  source: AdminAllTransactionsSource
): string {
  if (source === ADMIN_ALL_TXN_SOURCE_WALK_IN) {
    return ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_LABEL;
  }
  if (source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT) {
    return ADMIN_ALL_TXN_KPI_PEER_AMOUNT_LABEL;
  }
  if (source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) {
    return ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_LABEL;
  }
  return ADMIN_ALL_TXN_KPI_CP_AMOUNT_LABEL;
}

function amountNoteFor(source: AdminAllTransactionsSource): string {
  if (source === ADMIN_ALL_TXN_SOURCE_WALK_IN) {
    return ADMIN_ALL_TXN_KPI_WALK_IN_AMOUNT_NOTE;
  }
  if (source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT) {
    return ADMIN_ALL_TXN_KPI_PEER_AMOUNT_NOTE;
  }
  if (source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) {
    return ADMIN_ALL_TXN_KPI_OWNER_AMOUNT_NOTE;
  }
  return ADMIN_ALL_TXN_KPI_CP_AMOUNT_NOTE;
}

export function buildAdminAllTransactionsBusinessKpisPayload(
  input: GetAdminAllTransactionsBusinessKpisInput
): Record<string, unknown> {
  const fromDate = input.fromDate.trim();
  const toDate = input.toDate.trim();
  if (!canGetAdminAllTransactionsBusinessKpis({ fromDate, toDate })) {
    throw invalid(
      'All Transactions KPIs require both Lusaka dates and a span of at most 93 days.'
    );
  }
  if (
    input.source === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP &&
    (input.transactionType || input.requestType)
  ) {
    throw invalid('Completed Cash Pickup does not accept a type filter.');
  }
  if (
    input.source === ADMIN_ALL_TXN_SOURCE_WALK_IN &&
    input.requestType
  ) {
    throw invalid('Recorded Walk-In does not accept a Cash/Float type filter.');
  }
  if (
    (input.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
      input.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
    input.transactionType
  ) {
    throw invalid('Cash/Float sources do not accept a Walk-In type filter.');
  }

  const payload: Record<string, unknown> = {
    source: input.source,
    fromDate,
    toDate,
  };
  if (
    input.source === ADMIN_ALL_TXN_SOURCE_WALK_IN &&
    input.transactionType
  ) {
    payload.transactionType = input.transactionType;
  }
  if (
    (input.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
      input.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT) &&
    input.requestType
  ) {
    payload.requestType = input.requestType;
  }
  if (input.status) payload.status = input.status;
  return payload;
}

const COMPLETE_COUNT_KEYS = new Set(['state', 'count']);
const UNAVAILABLE_COUNT_KEYS = new Set(['state', 'reason']);
const NOT_APPLICABLE_COUNT_KEYS = new Set(['state', 'reason']);
const COMPLETE_AMOUNT_KEYS = new Set([
  'state',
  'amountNgwee',
  'amount',
  'currency',
]);
const UNAVAILABLE_AMOUNT_KEYS = new Set(['state', 'reason']);

function parseCountMetric(value: unknown, label: string): AdminAllTxnCountMetric {
  const metric = parseKpiCountMetric(value, label);
  if (metric.state === 'not_applicable') {
    throw invalid(`Invalid ${label} state.`);
  }
  return metric;
}

function parseKpiCountMetric(
  value: unknown,
  label: string
): AdminAllTxnKpiCountMetric {
  const record = asRecord(value);
  if (!record) throw invalid(`Invalid ${label}.`);
  if (record.state === 'complete') {
    rejectUnexpectedKeys(record, COMPLETE_COUNT_KEYS, `${label} metric`);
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
    rejectUnexpectedKeys(record, UNAVAILABLE_COUNT_KEYS, `${label} metric`);
    const reason = asTrimmedString(record.reason);
    if (!reason) throw invalid(`Invalid ${label} unavailable reason.`);
    return { state: 'unavailable', reason };
  }
  if (record.state === 'not_applicable') {
    rejectUnexpectedKeys(record, NOT_APPLICABLE_COUNT_KEYS, `${label} metric`);
    const reason = asTrimmedString(record.reason);
    if (!reason) throw invalid(`Invalid ${label} not_applicable reason.`);
    return { state: 'not_applicable', reason };
  }
  throw invalid(`Invalid ${label} state.`);
}

function requireUnavailableMetric(
  metric: AdminAllTxnKpiCountMetric,
  label: string
): void {
  if (metric.state !== 'unavailable') {
    throw invalid(`${label} must remain unavailable on the deployed KPI response.`);
  }
}

function parseAmountMetric(
  value: unknown,
  label: string
): AdminAllTxnAmountMetric {
  const record = asRecord(value);
  if (!record) throw invalid(`Invalid ${label}.`);
  if (record.state === 'complete') {
    rejectUnexpectedKeys(record, COMPLETE_AMOUNT_KEYS, `${label} metric`);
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
    rejectUnexpectedKeys(record, UNAVAILABLE_AMOUNT_KEYS, `${label} metric`);
    const reason = asTrimmedString(record.reason);
    if (!reason) throw invalid(`Invalid ${label} unavailable reason.`);
    return { state: 'unavailable', reason };
  }
  throw invalid(`Invalid ${label} state.`);
}

function parseNullableCount(
  value: unknown,
  label: string
): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw invalid(`Invalid ${label}.`);
  }
  return value;
}

function expectedTransactionType(
  input: GetAdminAllTransactionsBusinessKpisInput
): AdminAllTxnWalkInType | null {
  return input.source === ADMIN_ALL_TXN_SOURCE_WALK_IN
    ? input.transactionType ?? null
    : null;
}

function expectedRequestType(
  input: GetAdminAllTransactionsBusinessKpisInput
): AdminAllTxnRequestType | null {
  return input.source === ADMIN_ALL_TXN_SOURCE_PEER_CASH_FLOAT ||
    input.source === ADMIN_ALL_TXN_SOURCE_OWNER_CASH_FLOAT
    ? input.requestType ?? null
    : null;
}

export function parseGetAdminAllTransactionsBusinessKpisResponse(
  data: unknown,
  expected: GetAdminAllTransactionsBusinessKpisInput
): GetAdminAllTransactionsBusinessKpisResponse {
  const root = asRecord(data);
  if (!root) {
    throw invalid('Invalid getAdminAllTransactionsBusinessKpis response.');
  }
  rejectUnexpectedKeys(root, RESPONSE_KEYS, 'response');
  if (
    !isAdminAllTransactionsSource(root.source) ||
    root.source !== expected.source
  ) {
    throw invalid('KPI source does not match the request.');
  }
  const fromDate = asTrimmedString(root.fromDate);
  const toDate = asTrimmedString(root.toDate);
  if (
    fromDate !== expected.fromDate.trim() ||
    toDate !== expected.toDate.trim()
  ) {
    throw invalid('KPI dates do not match the request.');
  }
  if (root.timeZone !== ADMIN_ALL_TXN_TIME_ZONE) {
    throw invalid('KPI timeZone must be Africa/Lusaka.');
  }
  const transactionType = expectedTransactionType(expected);
  const requestType = expectedRequestType(expected);
  const status = expected.status ?? null;
  if ((root.transactionType ?? null) !== transactionType) {
    throw invalid('KPI transactionType does not match the request.');
  }
  if ((root.requestType ?? null) !== requestType) {
    throw invalid('KPI requestType does not match the request.');
  }
  if ((root.status ?? null) !== status) {
    throw invalid('KPI status does not match the request.');
  }
  const dateField =
    expected.source === ADMIN_ALL_TXN_SOURCE_WALK_IN
      ? 'recordedAtIso'
      : 'completedAtIso';
  if (root.dateField !== dateField) {
    throw invalid('KPI dateField does not match the source.');
  }
  const hasDateMeaning = Object.prototype.hasOwnProperty.call(
    root,
    'dateMeaning'
  );
  let dateMeaning: typeof ADMIN_ALL_TXN_KPI_DATE_MEANING | null = null;
  if (hasDateMeaning) {
    if (root.dateMeaning !== ADMIN_ALL_TXN_KPI_DATE_MEANING) {
      throw invalid('KPI dateMeaning is invalid.');
    }
    dateMeaning = ADMIN_ALL_TXN_KPI_DATE_MEANING;
  }
  const countKind =
    expected.source === ADMIN_ALL_TXN_SOURCE_WALK_IN ? 'recorded' : 'completed';
  if (root.countKind !== countKind) {
    throw invalid('KPI countKind does not match the source.');
  }
  const amountField =
    expected.source === ADMIN_ALL_TXN_SOURCE_CASH_PICKUP
      ? 'reservationAmountNgwee'
      : 'amountNgwee';
  if (root.amountField !== amountField) {
    throw invalid('KPI amountField does not match the source.');
  }
  const amountLabel = asTrimmedString(root.amountLabel);
  if (amountLabel !== adminAllTxnKpiAmountLabel(expected.source)) {
    throw invalid('KPI amountLabel does not match the source.');
  }
  const amountNote = asTrimmedString(root.amountNote);
  if (amountNote !== amountNoteFor(expected.source)) {
    throw invalid('KPI amountNote does not match the source.');
  }
  if (root.directoryOrder !== 'activatedAtIsoDescBusinessIdDesc') {
    throw invalid('KPI directoryOrder is invalid.');
  }
  if (
    root.scanDirectoryDocumentLimit !==
      MAX_ADMIN_ALL_TXN_KPI_DIRECTORY_DOCUMENTS ||
    root.scanMatchingDocumentLimit !==
      MAX_ADMIN_ALL_TXN_KPI_MATCHING_DOCUMENTS ||
    root.scanDocumentLimitPerBusiness !==
      MAX_ADMIN_ALL_TXN_KPI_SCAN_DOCUMENTS_PER_BUSINESS ||
    root.scanRequestDocumentLimit !== MAX_ADMIN_ALL_TXN_KPI_REQUEST_DOCUMENTS ||
    root.scanDeadlineMs !== ADMIN_ALL_TXN_KPI_SCAN_DEADLINE_MS
  ) {
    throw invalid('KPI scan bounds are invalid.');
  }

  const sourceCount = parseCountMetric(root.sourceCount, 'sourceCount');
  const sourceAmount = parseAmountMetric(root.sourceAmount, 'sourceAmount');
  const totalTransactions = parseKpiCountMetric(
    root.totalTransactions,
    'totalTransactions'
  );
  const pendingOrProcessing = parseKpiCountMetric(
    root.pendingOrProcessing,
    'pendingOrProcessing'
  );
  const failedOrCancelled = parseKpiCountMetric(
    root.failedOrCancelled,
    'failedOrCancelled'
  );
  if (totalTransactions.state === 'not_applicable') {
    throw invalid('KPI totalTransactions cannot be not_applicable.');
  }

  if (dateMeaning === null) {
    requireUnavailableMetric(totalTransactions, 'totalTransactions');
    requireUnavailableMetric(pendingOrProcessing, 'pendingOrProcessing');
    requireUnavailableMetric(failedOrCancelled, 'failedOrCancelled');
  } else if (expected.source === ADMIN_ALL_TXN_SOURCE_WALK_IN) {
    if (
      pendingOrProcessing.state !== 'not_applicable' ||
      failedOrCancelled.state !== 'not_applicable'
    ) {
      throw invalid('Walk-In pending and failed KPIs must be not_applicable.');
    }
  } else if (
    pendingOrProcessing.state === 'not_applicable' ||
    failedOrCancelled.state === 'not_applicable'
  ) {
    throw invalid('Pending and failed KPIs are not_applicable only for Walk-In.');
  }

  const eligibleBusinessCount = parseNullableCount(
    root.eligibleBusinessCount,
    'eligibleBusinessCount'
  );
  const excludedUnmappableCount = parseNullableCount(
    root.excludedUnmappableCount,
    'excludedUnmappableCount'
  );
  if (sourceCount.state === 'complete' || sourceAmount.state === 'complete') {
    if (
      sourceCount.state !== 'complete' ||
      sourceAmount.state !== 'complete' ||
      eligibleBusinessCount === null ||
      excludedUnmappableCount === null
    ) {
      throw invalid('KPI source count and amount must be complete together.');
    }
  } else if (dateMeaning === null) {
    if (eligibleBusinessCount !== null || excludedUnmappableCount !== null) {
      throw invalid(
        'Unavailable KPI scans must not report a partial directory count.'
      );
    }
  } else if (
    excludedUnmappableCount !== null &&
    eligibleBusinessCount === null
  ) {
    throw invalid(
      'A completed excluded count requires an eligible Business count.'
    );
  }

  return {
    source: expected.source,
    fromDate,
    toDate,
    timeZone: ADMIN_ALL_TXN_TIME_ZONE,
    transactionType,
    requestType,
    status: status as AdminAllTxnBusinessStatus | null,
    dateField,
    dateMeaning,
    countKind,
    amountField,
    amountLabel,
    amountNote,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDirectoryDocumentLimit: MAX_ADMIN_ALL_TXN_KPI_DIRECTORY_DOCUMENTS,
    scanMatchingDocumentLimit: MAX_ADMIN_ALL_TXN_KPI_MATCHING_DOCUMENTS,
    scanDocumentLimitPerBusiness:
      MAX_ADMIN_ALL_TXN_KPI_SCAN_DOCUMENTS_PER_BUSINESS,
    scanRequestDocumentLimit: MAX_ADMIN_ALL_TXN_KPI_REQUEST_DOCUMENTS,
    scanDeadlineMs: ADMIN_ALL_TXN_KPI_SCAN_DEADLINE_MS,
    eligibleBusinessCount,
    sourceCount,
    sourceAmount,
    excludedUnmappableCount,
    totalTransactions,
    pendingOrProcessing,
    failedOrCancelled,
  };
}

export function mapAdminAllTxnKpisError(err: unknown): AdminAllTxnKpisError {
  return mapAdminAllTxnRowsError(err);
}
