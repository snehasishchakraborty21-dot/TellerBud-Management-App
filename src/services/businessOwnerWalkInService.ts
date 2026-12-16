import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerWalkInError,
  parseGetBusinessOwnerWalkInRecordResponse,
  parseListBusinessOwnerWalkInRecordsResponse,
} from '../auth/businessOwnerWalkIn';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerWalkInError,
  GetBusinessOwnerWalkInRecordResponse,
  ListBusinessOwnerWalkInRecordsInput,
  ListBusinessOwnerWalkInRecordsResponse,
  OwnerWalkInTransactionType,
} from '../types/businessOwnerWalkIn';
import {
  DEFAULT_OWNER_WALK_IN_PAGE_SIZE,
  MAX_OWNER_WALK_IN_DATE_RANGE_DAYS,
  MAX_OWNER_WALK_IN_PAGE_SIZE,
  OWNER_WALK_IN_ID_PATTERN,
  OWNER_WALK_IN_TRANSACTION_TYPES,
} from '../types/businessOwnerWalkIn';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Walk-In activity requires a live Business Owner session.',
    } satisfies BusinessOwnerWalkInError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view Walk-In activity.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerWalkInError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_WALK_IN_PAGE_SIZE, 1),
    MAX_OWNER_WALK_IN_PAGE_SIZE
  );
}

function normalizeOptionalTransactionType(
  type: OwnerWalkInTransactionType | null | undefined
): OwnerWalkInTransactionType | null {
  if (type === null || type === undefined) return null;
  if (
    !(OWNER_WALK_IN_TRANSACTION_TYPES as readonly string[]).includes(type)
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'transactionType must be deposit, withdrawal, or purchase.',
    } satisfies BusinessOwnerWalkInError;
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
    } satisfies BusinessOwnerWalkInError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies BusinessOwnerWalkInError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_OWNER_WALK_IN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_OWNER_WALK_IN_DATE_RANGE_DAYS} days.`,
        } satisfies BusinessOwnerWalkInError;
      }
    }
  }
}

/**
 * Business Owner: one page of `listBusinessOwnerWalkInRecords`.
 * Never sends businessId — scope is server-owned session.businessId.
 */
export async function listBusinessOwnerWalkInRecordsPage(
  input?: ListBusinessOwnerWalkInRecordsInput
): Promise<ListBusinessOwnerWalkInRecordsResponse> {
  try {
    await assertSignedInOwnerSession();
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
      'listBusinessOwnerWalkInRecords'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerWalkInRecordsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerWalkInError(err);
  }
}

/** Business Owner: `getBusinessOwnerWalkInRecord` by walkInId only. */
export async function getBusinessOwnerWalkInRecord(
  walkInId: string
): Promise<GetBusinessOwnerWalkInRecordResponse> {
  try {
    await assertSignedInOwnerSession();
    const id = walkInId.trim();
    if (!OWNER_WALK_IN_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'walkInId must match TB-WLK-######…',
      } satisfies BusinessOwnerWalkInError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerWalkInRecord'
    );
    const result = await callable({ walkInId: id });
    return parseGetBusinessOwnerWalkInRecordResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerWalkInError(err);
  }
}
