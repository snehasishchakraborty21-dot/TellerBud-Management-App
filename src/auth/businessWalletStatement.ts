import { formatAdminBusinessWalletNgweeAsZmw } from './adminBusinesses';
import type {
  BusinessWalletStatementEntry,
  BusinessWalletStatementError,
  BusinessWalletStatementErrorKind,
  BusinessWalletStatementFailure,
  BusinessWalletStatementFormat,
  BusinessWalletStatementRequest,
  BusinessWalletStatementRole,
  BusinessWalletStatementSuccess,
} from '../types/businessWalletStatement';
import {
  BUSINESS_WALLET_STATEMENT_BUSINESS_ID_PATTERN,
  BUSINESS_WALLET_STATEMENT_ENTRY_KEYS,
  BUSINESS_WALLET_STATEMENT_FAILURES,
  BUSINESS_WALLET_STATEMENT_FORMATS,
  BUSINESS_WALLET_STATEMENT_RESPONSE_KEYS,
  BUSINESS_WALLET_STATEMENT_TIME_ZONE,
  MAX_BUSINESS_WALLET_STATEMENT_INCLUSIVE_DAYS,
  MAX_BUSINESS_WALLET_STATEMENT_ROWS,
  MAX_MANUAL_BUSINESS_CREDIT_NGWEE,
} from '../types/businessWalletStatement';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PRECISE_ISO_PATTERN =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/;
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
  'callerUid',
] as const;

export interface PreciseTimestamp {
  seconds: number;
  nanoseconds: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function fail(
  kind: BusinessWalletStatementErrorKind,
  message: string
): never {
  throw { kind, message } satisfies BusinessWalletStatementError;
}

function malformed(message: string): never {
  fail('unknown', message);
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

function containsSensitiveField(record: Record<string, unknown>): boolean {
  return SENSITIVE_FIELD_NAMES.some((key) =>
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

function isFailure(
  value: unknown
): value is BusinessWalletStatementFailure {
  return (
    typeof value === 'string' &&
    (BUSINESS_WALLET_STATEMENT_FAILURES as readonly string[]).includes(value)
  );
}

export function isCanonicalBusinessWalletStatementBusinessId(
  value: unknown
): value is string {
  return (
    typeof value === 'string' &&
    BUSINESS_WALLET_STATEMENT_BUSINESS_ID_PATTERN.test(value.trim())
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

export function lusakaCivilDateFromUtcMs(utcMs: number = Date.now()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_WALLET_STATEMENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(utcMs));
  const read = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${read('year')}-${read('month')}-${read('day')}`;
}

export function defaultStatementPeriod(nowMs: number = Date.now()): {
  fromDate: string;
  toDate: string;
} {
  const toDate = lusakaCivilDateFromUtcMs(nowMs);
  return {
    fromDate: `${toDate.slice(0, 8)}01`,
    toDate,
  };
}

export function inclusiveCalendarDays(fromDate: string, toDate: string): number {
  const start = Date.UTC(
    Number(fromDate.slice(0, 4)),
    Number(fromDate.slice(5, 7)) - 1,
    Number(fromDate.slice(8, 10))
  );
  const end = Date.UTC(
    Number(toDate.slice(0, 4)),
    Number(toDate.slice(5, 7)) - 1,
    Number(toDate.slice(8, 10))
  );
  return Math.round((end - start) / 86_400_000) + 1;
}

export function parsePreciseIsoTimestamp(
  value: unknown
): PreciseTimestamp | null {
  if (typeof value !== 'string') return null;
  const match = PRECISE_ISO_PATTERN.exec(value);
  if (!match) return null;
  const secondsMs = Date.parse(`${match[1]}Z`);
  if (Number.isNaN(secondsMs)) return null;
  const fraction = (match[2] || '').padEnd(9, '0');
  const nanoseconds = Number(fraction);
  if (!Number.isInteger(nanoseconds) || nanoseconds < 0 || nanoseconds > 999_999_999) {
    return null;
  }
  return {
    seconds: Math.floor(secondsMs / 1000),
    nanoseconds,
  };
}

export function comparePreciseTimestamps(
  left: PreciseTimestamp,
  right: PreciseTimestamp
): number {
  if (left.seconds !== right.seconds) {
    return left.seconds < right.seconds ? -1 : 1;
  }
  if (left.nanoseconds !== right.nanoseconds) {
    return left.nanoseconds < right.nanoseconds ? -1 : 1;
  }
  return 0;
}

export function validateStatementDateRange(
  fromDate: string,
  toDate: string,
  nowMs: number = Date.now()
): void {
  if (!fromDate || !toDate) {
    fail('invalid_request', 'From Date and To Date are required.');
  }
  if (!isValidCivilDate(fromDate) || !isValidCivilDate(toDate)) {
    fail('invalid_date_range', 'Enter valid calendar dates.');
  }
  if (fromDate > toDate) {
    fail('invalid_date_range', 'From Date must be on or before To Date.');
  }
  const today = lusakaCivilDateFromUtcMs(nowMs);
  if (fromDate > today || toDate > today) {
    fail('future_dates', 'Statement dates cannot be in the future.');
  }
  if (
    inclusiveCalendarDays(fromDate, toDate) >
    MAX_BUSINESS_WALLET_STATEMENT_INCLUSIVE_DAYS
  ) {
    fail(
      'invalid_date_range',
      'Statement period cannot exceed 93 inclusive days.'
    );
  }
}

export function buildBusinessWalletStatementPayload(
  filters: BusinessWalletStatementRequest,
  businessId?: string
): Record<string, unknown> {
  validateStatementDateRange(filters.fromDate, filters.toDate);
  if (
    !(BUSINESS_WALLET_STATEMENT_FORMATS as readonly string[]).includes(
      filters.format
    )
  ) {
    fail('invalid_request', 'Choose PDF or CSV.');
  }
  const payload: Record<string, unknown> = {
    fromDate: filters.fromDate,
    toDate: filters.toDate,
    format: filters.format,
  };
  if (businessId !== undefined) {
    if (!isCanonicalBusinessWalletStatementBusinessId(businessId)) {
      fail('invalid_request', 'businessId must be a canonical TB-BIZ-###### id.');
    }
    payload.businessId = businessId.trim();
  }
  return payload;
}

function parseNullableName(value: unknown, field: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') {
    malformed(`Statement ${field} was invalid.`);
  }
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.length > 200) {
    malformed(`Statement ${field} was invalid.`);
  }
  return trimmed;
}

function parseEntry(
  value: unknown,
  includeReason: boolean
): BusinessWalletStatementEntry {
  const root = asRecord(value);
  if (!root || containsSensitiveField(root)) {
    malformed('Statement entry payload was malformed.');
  }
  const optional = includeReason ? (['reason'] as const) : [];
  if (!hasOnlyExpectedKeys(root, BUSINESS_WALLET_STATEMENT_ENTRY_KEYS, optional)) {
    malformed('Statement entry payload was malformed.');
  }
  if (typeof root.entryId !== 'string' || root.entryId.trim() === '') {
    malformed('Statement entry reference was invalid.');
  }
  if (root.type !== 'manual_credit' || root.direction !== 'credit') {
    malformed('Statement entry type was invalid.');
  }
  if (!isPositiveManualCreditNgwee(root.amountNgwee)) {
    malformed('Statement entry amount was invalid.');
  }
  if (!parsePreciseIsoTimestamp(root.createdAt)) {
    malformed('Statement entry timestamp was invalid.');
  }
  if (
    !isNonNegativeSafeInteger(root.settledBalanceNgweeAfter) ||
    !isNonNegativeSafeInteger(root.heldBalanceNgweeAfter) ||
    !isNonNegativeSafeInteger(root.availableBalanceNgweeAfter)
  ) {
    malformed('Statement entry balances were invalid.');
  }
  if (
    root.heldBalanceNgweeAfter > root.settledBalanceNgweeAfter ||
    root.availableBalanceNgweeAfter !==
      root.settledBalanceNgweeAfter - root.heldBalanceNgweeAfter
  ) {
    malformed('Statement entry available balance was inconsistent.');
  }
  if (
    root.settledBalanceNgweeAfter < root.amountNgwee ||
    root.availableBalanceNgweeAfter < root.amountNgwee
  ) {
    malformed('Statement entry credit invariants were invalid.');
  }

  const entry: BusinessWalletStatementEntry = {
    entryId: root.entryId.trim(),
    createdAt: root.createdAt as string,
    type: 'manual_credit',
    direction: 'credit',
    amountNgwee: root.amountNgwee,
    settledBalanceNgweeAfter: root.settledBalanceNgweeAfter,
    heldBalanceNgweeAfter: root.heldBalanceNgweeAfter,
    availableBalanceNgweeAfter: root.availableBalanceNgweeAfter,
  };

  if (includeReason && Object.prototype.hasOwnProperty.call(root, 'reason')) {
    if (typeof root.reason !== 'string') {
      malformed('Statement entry reason was invalid.');
    }
    const reason = root.reason.trim();
    if (reason === '' || reason.length > 200) {
      malformed('Statement entry reason was invalid.');
    }
    entry.reason = reason;
  }
  return entry;
}

function assertBalances(
  settled: number,
  held: number,
  available: number,
  label: string
): void {
  if (held > settled || available !== settled - held) {
    malformed(`Statement ${label} balances were inconsistent.`);
  }
}

export function parseBusinessWalletStatementResponse(
  data: unknown,
  options: {
    expectedBusinessId: string;
    expectedFromDate: string;
    expectedToDate: string;
    expectedFormat: BusinessWalletStatementFormat;
    role: BusinessWalletStatementRole;
  }
): BusinessWalletStatementSuccess {
  const root = asRecord(data);
  if (!root || containsSensitiveField(root)) {
    malformed('Empty or invalid statement response.');
  }
  if (!hasOnlyExpectedKeys(root, BUSINESS_WALLET_STATEMENT_RESPONSE_KEYS)) {
    malformed('Statement response contained unexpected fields.');
  }
  if (!isCanonicalBusinessWalletStatementBusinessId(root.businessId)) {
    malformed('Statement Business ID was invalid.');
  }
  if (root.businessId.trim() !== options.expectedBusinessId.trim()) {
    fail(
      'permission_denied',
      'Statement response did not match the authorised Business.'
    );
  }
  if (typeof root.generationId !== 'string' || !UUID_PATTERN.test(root.generationId)) {
    malformed('Statement generation reference was invalid.');
  }
  if (root.format !== options.expectedFormat) {
    malformed('Statement format did not match the request.');
  }
  if (root.currency !== 'ZMW') {
    malformed('Statement currency was invalid.');
  }
  if (root.timeZone !== BUSINESS_WALLET_STATEMENT_TIME_ZONE) {
    malformed('Statement timezone was invalid.');
  }
  if (root.fromDate !== options.expectedFromDate || root.toDate !== options.expectedToDate) {
    malformed('Statement period did not match the request.');
  }
  if (
    typeof root.fromDate !== 'string' ||
    typeof root.toDate !== 'string' ||
    !isValidCivilDate(root.fromDate) ||
    !isValidCivilDate(root.toDate)
  ) {
    malformed('Statement period was invalid.');
  }
  const effectiveFrom = parsePreciseIsoTimestamp(root.effectiveFromAt);
  const effectiveTo = parsePreciseIsoTimestamp(root.effectiveToAt);
  const cutoff = parsePreciseIsoTimestamp(root.financialCutoffAt);
  const generated = parsePreciseIsoTimestamp(root.generatedAt);
  if (!effectiveFrom || !effectiveTo || !cutoff || !generated) {
    malformed('Statement timestamps were invalid.');
  }
  if (typeof root.effectiveToInclusive !== 'boolean') {
    malformed('Statement effective period boundary was invalid.');
  }
  if (typeof root.partialCurrentDay !== 'boolean') {
    malformed('Statement current-day flag was invalid.');
  }
  if (root.partialCurrentDay && root.effectiveToInclusive !== true) {
    malformed('Partial current-day statement boundary was invalid.');
  }
  if (
    root.effectiveToInclusive &&
    comparePreciseTimestamps(cutoff, effectiveTo) !== 0
  ) {
    malformed('Inclusive statement cutoff did not match the effective end.');
  }
  if (
    !root.effectiveToInclusive &&
    comparePreciseTimestamps(cutoff, effectiveTo) < 0
  ) {
    malformed('Exclusive statement cutoff preceded the effective end.');
  }
  if (comparePreciseTimestamps(effectiveFrom, effectiveTo) >= 0) {
    malformed('Statement effective period was invalid.');
  }
  if (root.statementEligibility !== 'eligible') {
    malformed('Statement was not eligible.');
  }
  if (root.historyCompleteness !== 'provable_complete') {
    malformed('Statement history completeness was invalid.');
  }
  if (
    !isNonNegativeSafeInteger(root.openingSettledBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.openingHeldBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.openingAvailableBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.closingSettledBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.closingHeldBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.closingAvailableBalanceNgwee) ||
    !isNonNegativeSafeInteger(root.totalCreditsNgwee)
  ) {
    malformed('Statement balances were invalid.');
  }
  assertBalances(
    root.openingSettledBalanceNgwee,
    root.openingHeldBalanceNgwee,
    root.openingAvailableBalanceNgwee,
    'opening'
  );
  assertBalances(
    root.closingSettledBalanceNgwee,
    root.closingHeldBalanceNgwee,
    root.closingAvailableBalanceNgwee,
    'closing'
  );
  if (
    root.totalDebitsNgwee !== null ||
    root.totalHoldsNgwee !== null ||
    root.totalReleasesNgwee !== null ||
    root.debitTotalApplicability !== 'not_applicable' ||
    root.holdMovementApplicability !== 'not_applicable' ||
    root.releaseMovementApplicability !== 'not_applicable'
  ) {
    malformed('Statement movement totals were invalid.');
  }
  if (!Array.isArray(root.entries)) {
    malformed('Statement entries were invalid.');
  }
  if (
    !isNonNegativeSafeInteger(root.transactionCount) ||
    root.transactionCount !== root.entries.length ||
    root.transactionCount > MAX_BUSINESS_WALLET_STATEMENT_ROWS
  ) {
    malformed('Statement transaction count was invalid.');
  }

  const includeReason = options.role === 'super_admin';
  const entries = root.entries.map((entry) => parseEntry(entry, includeReason));
  const seen = new Set<string>();
  let previousTime: PreciseTimestamp | null = null;
  let runningSettled = root.openingSettledBalanceNgwee;
  let runningHeld = root.openingHeldBalanceNgwee;
  let creditSum = 0;
  for (const entry of entries) {
    if (seen.has(entry.entryId)) {
      malformed('Statement response contained duplicate entries.');
    }
    seen.add(entry.entryId);
    const created = parsePreciseIsoTimestamp(entry.createdAt);
    if (!created) {
      malformed('Statement entry timestamp was invalid.');
    }
    if (previousTime && comparePreciseTimestamps(created, previousTime) < 0) {
      malformed('Statement entries were not in chronological order.');
    }
    previousTime = created;
    if (comparePreciseTimestamps(created, effectiveFrom) < 0) {
      malformed('Statement entry was outside the effective period.');
    }
    const cutoffCompare = comparePreciseTimestamps(created, effectiveTo);
    if (root.effectiveToInclusive ? cutoffCompare > 0 : cutoffCompare >= 0) {
      malformed('Statement entry was outside the effective period.');
    }
    if (entry.heldBalanceNgweeAfter !== runningHeld) {
      malformed('Statement running held balance was inconsistent.');
    }
    if (entry.settledBalanceNgweeAfter !== runningSettled + entry.amountNgwee) {
      malformed('Statement running settled balance was inconsistent.');
    }
    if (
      entry.availableBalanceNgweeAfter !==
      runningSettled - runningHeld + entry.amountNgwee
    ) {
      malformed('Statement running available balance was inconsistent.');
    }
    runningSettled = entry.settledBalanceNgweeAfter;
    runningHeld = entry.heldBalanceNgweeAfter;
    creditSum += entry.amountNgwee;
    if (!Number.isSafeInteger(creditSum)) {
      malformed('Statement credit total was invalid.');
    }
  }

  if (creditSum !== root.totalCreditsNgwee) {
    malformed('Statement total credits were inconsistent.');
  }
  if (root.closingHeldBalanceNgwee !== root.openingHeldBalanceNgwee) {
    malformed('Statement closing held balance was inconsistent.');
  }
  if (
    root.closingSettledBalanceNgwee !==
    root.openingSettledBalanceNgwee + root.totalCreditsNgwee
  ) {
    malformed('Statement closing settled balance was inconsistent.');
  }
  if (entries.length === 0) {
    if (
      root.closingSettledBalanceNgwee !== root.openingSettledBalanceNgwee ||
      root.closingAvailableBalanceNgwee !== root.openingAvailableBalanceNgwee
    ) {
      malformed('Empty statement balances were inconsistent.');
    }
  } else {
    const last = entries[entries.length - 1];
    if (
      last.settledBalanceNgweeAfter !== root.closingSettledBalanceNgwee ||
      last.heldBalanceNgweeAfter !== root.closingHeldBalanceNgwee ||
      last.availableBalanceNgweeAfter !== root.closingAvailableBalanceNgwee
    ) {
      malformed('Statement closing balances did not match the last entry.');
    }
  }

  return {
    generationId: root.generationId,
    businessId: root.businessId.trim(),
    tradingName: parseNullableName(root.tradingName, 'trading name'),
    legalBusinessName: parseNullableName(
      root.legalBusinessName,
      'legal Business name'
    ),
    format: root.format as BusinessWalletStatementFormat,
    currency: 'ZMW',
    timeZone: BUSINESS_WALLET_STATEMENT_TIME_ZONE,
    fromDate: root.fromDate,
    toDate: root.toDate,
    effectiveFromAt: root.effectiveFromAt as string,
    effectiveToAt: root.effectiveToAt as string,
    effectiveToInclusive: root.effectiveToInclusive,
    financialCutoffAt: root.financialCutoffAt as string,
    generatedAt: root.generatedAt as string,
    partialCurrentDay: root.partialCurrentDay,
    statementEligibility: 'eligible',
    historyCompleteness: 'provable_complete',
    openingSettledBalanceNgwee: root.openingSettledBalanceNgwee,
    openingHeldBalanceNgwee: root.openingHeldBalanceNgwee,
    openingAvailableBalanceNgwee: root.openingAvailableBalanceNgwee,
    totalCreditsNgwee: root.totalCreditsNgwee,
    totalDebitsNgwee: null,
    totalHoldsNgwee: null,
    totalReleasesNgwee: null,
    debitTotalApplicability: 'not_applicable',
    holdMovementApplicability: 'not_applicable',
    releaseMovementApplicability: 'not_applicable',
    transactionCount: root.transactionCount,
    entries,
    closingSettledBalanceNgwee: root.closingSettledBalanceNgwee,
    closingHeldBalanceNgwee: root.closingHeldBalanceNgwee,
    closingAvailableBalanceNgwee: root.closingAvailableBalanceNgwee,
  };
}

export function formatBusinessWalletStatementNgweeAsZmw(ngwee: number): string {
  if (!Number.isSafeInteger(ngwee) || ngwee < 0) {
    return formatAdminBusinessWalletNgweeAsZmw(ngwee);
  }
  const whole = Math.floor(ngwee / 100);
  const fraction = String(ngwee % 100).padStart(2, '0');
  return `ZMW ${whole.toLocaleString('en-US')}.${fraction}`;
}

export function formatBusinessWalletStatementNgweePlain(ngwee: number): string {
  if (!Number.isSafeInteger(ngwee) || ngwee < 0) {
    malformed('Statement amount was invalid.');
  }
  const whole = Math.floor(ngwee / 100);
  const fraction = String(ngwee % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function lusakaInstantMillis(iso: string): number | null {
  const parsed = parsePreciseIsoTimestamp(iso);
  if (!parsed) return null;
  return parsed.seconds * 1000 + Math.floor(parsed.nanoseconds / 1_000_000);
}

function lusakaPart(
  iso: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormatPart[] | null {
  const millis = lusakaInstantMillis(iso);
  if (millis === null) return null;
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_WALLET_STATEMENT_TIME_ZONE,
    hour12: false,
    ...options,
  }).formatToParts(new Date(millis));
}

function readPart(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes
): string {
  return parts.find((part) => part.type === type)?.value ?? '';
}

export function formatBusinessWalletStatementDateTime(iso: string): string {
  const parsed = parsePreciseIsoTimestamp(iso);
  if (!parsed) return '—';
  const millis = parsed.seconds * 1000 + Math.floor(parsed.nanoseconds / 1_000_000);
  return new Date(millis).toLocaleString('en-GB', {
    timeZone: BUSINESS_WALLET_STATEMENT_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatBusinessWalletStatementCivilDate(civilDate: string): string {
  if (!isValidCivilDate(civilDate)) return civilDate;
  const day = Number(civilDate.slice(8, 10));
  const month = MONTH_NAMES[Number(civilDate.slice(5, 7)) - 1];
  return `${day} ${month} ${civilDate.slice(0, 4)}`;
}

export function formatBusinessWalletStatementPeriod(
  fromDate: string,
  toDate: string
): string {
  if (fromDate === toDate) {
    return formatBusinessWalletStatementCivilDate(fromDate);
  }
  return `${formatBusinessWalletStatementCivilDate(fromDate)} – ${formatBusinessWalletStatementCivilDate(toDate)}`;
}

export function formatBusinessWalletStatementCatInstant(iso: string): string {
  const parts = lusakaPart(iso, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (!parts) return iso;
  return `${readPart(parts, 'day')} ${readPart(parts, 'month')} ${readPart(parts, 'year')}, ${readPart(parts, 'hour')}:${readPart(parts, 'minute')}:${readPart(parts, 'second')} CAT`;
}

export function formatBusinessWalletStatementCatDateTime(iso: string): string {
  const parts = lusakaPart(iso, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  if (!parts) return '—';
  return `${readPart(parts, 'day')} ${readPart(parts, 'month')} ${readPart(parts, 'year')}, ${readPart(parts, 'hour')}:${readPart(parts, 'minute')}:${readPart(parts, 'second')}`;
}

export function lusakaCivilDateFromIso(iso: string): string | null {
  const millis = lusakaInstantMillis(iso);
  if (millis === null) return null;
  return lusakaCivilDateFromUtcMs(millis);
}

export function isLusakaCivilDayStart(iso: string, civilDate: string): boolean {
  const parts = lusakaPart(iso, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parsed = parsePreciseIsoTimestamp(iso);
  if (!parts || !parsed) return false;
  return (
    `${readPart(parts, 'year')}-${readPart(parts, 'month')}-${readPart(parts, 'day')}` ===
      civilDate &&
    readPart(parts, 'hour') === '00' &&
    readPart(parts, 'minute') === '00' &&
    readPart(parts, 'second') === '00' &&
    parsed.nanoseconds === 0
  );
}

export function nextCivilDate(civilDate: string): string {
  const utc = Date.UTC(
    Number(civilDate.slice(0, 4)),
    Number(civilDate.slice(5, 7)) - 1,
    Number(civilDate.slice(8, 10)) + 1
  );
  const next = new Date(utc);
  const year = next.getUTCFullYear();
  const month = String(next.getUTCMonth() + 1).padStart(2, '0');
  const day = String(next.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatBusinessWalletStatementLusakaInstant(iso: string): string {
  const parsed = parsePreciseIsoTimestamp(iso);
  if (!parsed) return iso;
  const fractionMatch = /\.(\d{1,9})Z$/.exec(iso);
  const fraction = fractionMatch ? `.${fractionMatch[1]}` : '';
  return `${formatBusinessWalletStatementDateTime(iso)}${fraction} Africa/Lusaka (${iso})`;
}

export interface BusinessWalletStatementPresentation {
  businessName: string;
  legalBusinessName: string | null;
  statementPeriod: string;
  financialSnapshot: string;
  generationStarted: string;
  effectiveStartNote: string | null;
  includedThroughNote: string | null;
}

export function describeBusinessWalletStatementPresentation(
  statement: BusinessWalletStatementSuccess,
  fallbackBusinessName: string
): BusinessWalletStatementPresentation {
  const legalBusinessName =
    statement.legalBusinessName &&
    statement.legalBusinessName !== statement.tradingName
      ? statement.legalBusinessName
      : null;
  const startedOnRequestedDay = isLusakaCivilDayStart(
    statement.effectiveFromAt,
    statement.fromDate
  );
  const historicalCompleteDays =
    !statement.partialCurrentDay &&
    !statement.effectiveToInclusive &&
    isLusakaCivilDayStart(
      statement.effectiveToAt,
      nextCivilDate(statement.toDate)
    );
  return {
    businessName: statementDisplayName(statement, fallbackBusinessName),
    legalBusinessName,
    statementPeriod: formatBusinessWalletStatementPeriod(
      statement.fromDate,
      statement.toDate
    ),
    financialSnapshot: formatBusinessWalletStatementCatInstant(
      statement.financialCutoffAt
    ),
    generationStarted: formatBusinessWalletStatementCatInstant(
      statement.generatedAt
    ),
    effectiveStartNote: startedOnRequestedDay
      ? null
      : `Effective start ${formatBusinessWalletStatementCatInstant(statement.effectiveFromAt)}`,
    includedThroughNote: statement.partialCurrentDay
      ? `Included through ${formatBusinessWalletStatementCatInstant(statement.financialCutoffAt)}`
      : historicalCompleteDays
        ? null
        : statement.effectiveToInclusive
          ? `Included through ${formatBusinessWalletStatementCatInstant(statement.effectiveToAt)}`
          : null,
  };
}

export function statementDisplayName(
  statement: BusinessWalletStatementSuccess,
  fallbackName: string
): string {
  return statement.tradingName || fallbackName || 'Business';
}

export function businessWalletStatementErrorMessage(
  kind: BusinessWalletStatementErrorKind
): string {
  switch (kind) {
    case 'invalid_request':
      return 'Enter a valid statement period and format.';
    case 'invalid_date_range':
      return 'The selected statement period is invalid.';
    case 'future_dates':
      return 'Statement dates cannot be in the future.';
    case 'period_before_wallet_provisioning':
      return 'The selected period is before this wallet was provisioned.';
    case 'wallet_not_provisioned':
      return 'Wallet not provisioned.';
    case 'wallet_unavailable':
      return 'Wallet unavailable.';
    case 'incomplete_history':
    case 'missing_receipt_evidence':
    case 'ambiguous_chronology':
      return 'Statement unavailable. Wallet history is incomplete.';
    case 'unsupported_activity':
      return 'Statement unavailable. Unsupported wallet activity.';
    case 'invalid_financial_balances':
      return 'Statement unavailable. Wallet balances are invalid.';
    case 'excessive_transaction_volume':
      return 'Too many transactions. Choose a shorter date range.';
    case 'excessive_lifetime_history':
    case 'oversized_response':
      return 'Statement unavailable for this wallet history.';
    case 'generation_deadline':
      return 'Statement generation took too long. Try again.';
    case 'snapshot_unavailable':
      return 'Financial snapshot is unavailable. Try again.';
    case 'audit_persistence_failure':
      return 'Statement could not be recorded. Try again.';
    case 'authentication_failure':
      return 'Sign in again to download a statement.';
    case 'changed_business_membership':
      return 'Business membership changed. Sign in again.';
    case 'permission_denied':
      return 'This account is not authorised to download this statement.';
    case 'business_not_found':
      return 'The selected Business was not found.';
    case 'network':
      return 'Unable to download the statement right now.';
    case 'pdf_render':
      return 'The PDF statement could not be generated.';
    case 'csv_render':
      return 'The CSV statement could not be generated.';
    case 'pdf_page_limit':
      return 'The PDF statement exceeds the 40-page limit. Choose a shorter period.';
    case 'stale_session':
      return 'Statement download was cancelled because the session changed.';
    default:
      return 'Unable to download the statement right now.';
  }
}

export function mapBusinessWalletStatementError(
  err: unknown
): BusinessWalletStatementError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessWalletStatementError).message === 'string'
  ) {
    const mapped = err as BusinessWalletStatementError;
    return {
      kind: mapped.kind,
      message:
        mapped.message || businessWalletStatementErrorMessage(mapped.kind),
      code: mapped.code,
    };
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const normalized = code.replace(/^functions\//, '');
  const details =
    err && typeof err === 'object' && 'details' in err
      ? (err as { details?: unknown }).details
      : null;
  const detailsRecord = asRecord(details);
  const classified =
    detailsRecord && isFailure(detailsRecord.statementFailure)
      ? detailsRecord.statementFailure
      : null;
  if (classified) {
    return {
      kind: classified,
      message: businessWalletStatementErrorMessage(classified),
      code: normalized || code || undefined,
    };
  }

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'authentication_failure',
      message: businessWalletStatementErrorMessage('authentication_failure'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'permission-denied' || normalized === 'permission_denied') {
    return {
      kind: 'permission_denied',
      message: businessWalletStatementErrorMessage('permission_denied'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found') {
    return {
      kind: 'business_not_found',
      message: businessWalletStatementErrorMessage('business_not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_request',
      message: businessWalletStatementErrorMessage('invalid_request'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'deadline-exceeded') {
    return {
      kind: 'generation_deadline',
      message: businessWalletStatementErrorMessage('generation_deadline'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'resource-exhausted') {
    return {
      kind: 'excessive_transaction_volume',
      message: businessWalletStatementErrorMessage('excessive_transaction_volume'),
      code: normalized || code || undefined,
    };
  }
  const rawMessage =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  if (
    normalized === 'unavailable' ||
    /network|offline|failed to fetch/i.test(rawMessage)
  ) {
    return {
      kind: 'network',
      message: businessWalletStatementErrorMessage('network'),
      code: normalized || code || undefined,
    };
  }
  return {
    kind: 'unknown',
    message: businessWalletStatementErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function isBusinessWalletStatementAuthFailure(
  err: BusinessWalletStatementError
): boolean {
  return (
    err.kind === 'authentication_failure' ||
    err.kind === 'permission_denied' ||
    err.kind === 'changed_business_membership'
  );
}

export function sanitizeStatementFilenamePart(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
}

export function buildBusinessWalletStatementFilename(
  businessId: string,
  fromDate: string,
  toDate: string,
  format: BusinessWalletStatementFormat
): string {
  const id = sanitizeStatementFilenamePart(businessId);
  const from = sanitizeStatementFilenamePart(fromDate);
  const to = sanitizeStatementFilenamePart(toDate);
  return `TellerBud_Wallet_Statement_${id}_${from}_to_${to}.${format}`;
}
