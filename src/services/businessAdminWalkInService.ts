import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminWalkInError,
  parseGetBusinessAdminWalkInRecordResponse,
  parseListBusinessAdminWalkInRecordsResponse,
} from '../auth/businessAdminWalkIn';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminWalkInError,
  GetBusinessAdminWalkInRecordResponse,
  ListBusinessAdminWalkInRecordsInput,
  ListBusinessAdminWalkInRecordsResponse,
  OwnerWalkInTransactionType,
} from '../types/businessAdminWalkIn';
import {
  BA_WALK_IN_ID_PATTERN,
  BA_WALK_IN_TRANSACTION_TYPES,
  DEFAULT_BA_WALK_IN_PAGE_SIZE,
  MAX_BA_WALK_IN_DATE_RANGE_DAYS,
  MAX_BA_WALK_IN_PAGE_SIZE,
} from '../types/businessAdminWalkIn';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Walk-In activity requires a live Business Admin session.',
    } satisfies BusinessAdminWalkInError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view Walk-In activity.',
      code: 'unauthenticated',
    } satisfies BusinessAdminWalkInError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_WALK_IN_PAGE_SIZE, 1),
    MAX_BA_WALK_IN_PAGE_SIZE
  );
}

function normalizeOptionalTransactionType(
  type: OwnerWalkInTransactionType | null | undefined
): OwnerWalkInTransactionType | null {
  if (type === null || type === undefined) return null;
  if (!(BA_WALK_IN_TRANSACTION_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'transactionType must be deposit, withdrawal, or purchase.',
    } satisfies BusinessAdminWalkInError;
  }
  return type;
}

function normalizeOptionalCivilDate(
  value: string | null | undefined,
  field: 'fromDate' | 'toDate'
): string | null {
  if (value === null || value === undefined || value.trim() === '') {
    return null;
  }
  const trimmed = value.trim();
  if (!CIVIL_DATE_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: `${field} must be a Lusaka civil date (YYYY-MM-DD).`,
    } satisfies BusinessAdminWalkInError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessAdminWalkInError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_BA_WALK_IN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_BA_WALK_IN_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessAdminWalkInError;
      }
    }
  }
}

/**
 * Business Admin: one page of `listBusinessAdminWalkInRecords`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner or Super Admin Walk-In callables.
 */
export async function listBusinessAdminWalkInRecordsPage(
  input?: ListBusinessAdminWalkInRecordsInput
): Promise<ListBusinessAdminWalkInRecordsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const transactionType = normalizeOptionalTransactionType(
      input?.transactionType
    );
    const fromDate = normalizeOptionalCivilDate(input?.fromDate, 'fromDate');
    const toDate = normalizeOptionalCivilDate(input?.toDate, 'toDate');
    assertDateRange(fromDate, toDate);

    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (transactionType !== null) payload.transactionType = transactionType;
    if (fromDate !== null) payload.fromDate = fromDate;
    if (toDate !== null) payload.toDate = toDate;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminWalkInRecords'
    );
    const result = await callable(payload);
    return parseListBusinessAdminWalkInRecordsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminWalkInError(err);
  }
}

/** Business Admin: `getBusinessAdminWalkInRecord` by walkInId only. */
export async function getBusinessAdminWalkInRecord(
  walkInId: string
): Promise<GetBusinessAdminWalkInRecordResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = walkInId.trim();
    if (!BA_WALK_IN_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'walkInId must match TB-WLK-######…',
      } satisfies BusinessAdminWalkInError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminWalkInRecord'
    );
    const result = await callable({ walkInId: id });
    return parseGetBusinessAdminWalkInRecordResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminWalkInError(err);
  }
}
