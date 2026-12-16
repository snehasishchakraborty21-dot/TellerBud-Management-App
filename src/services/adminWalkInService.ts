import { httpsCallable } from 'firebase/functions';
import {
  mapAdminWalkInError,
  parseGetAdminWalkInRecordResponse,
  parseListAdminWalkInRecordsResponse,
} from '../auth/adminWalkIn';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminWalkInError,
  GetAdminWalkInRecordInput,
  GetAdminWalkInRecordResponse,
  ListAdminWalkInRecordsInput,
  ListAdminWalkInRecordsResponse,
  OwnerWalkInTransactionType,
} from '../types/adminWalkIn';
import {
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_WALK_IN_ID_PATTERN,
  ADMIN_WALK_IN_TRANSACTION_TYPES,
  DEFAULT_ADMIN_WALK_IN_PAGE_SIZE,
  MAX_ADMIN_WALK_IN_DATE_RANGE_DAYS,
  MAX_ADMIN_WALK_IN_PAGE_SIZE,
} from '../types/adminWalkIn';

const CIVIL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Walk-In activity requires a live Super Admin session.',
    } satisfies AdminWalkInError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Walk-In activity.',
      code: 'unauthenticated',
    } satisfies AdminWalkInError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_WALK_IN_PAGE_SIZE, 1),
    MAX_ADMIN_WALK_IN_PAGE_SIZE
  );
}

function requireBusinessId(businessId: string): string {
  const id = businessId.trim();
  if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical TB-BIZ-###### id.',
    } satisfies AdminWalkInError;
  }
  return id;
}

function normalizeOptionalTransactionType(
  type: OwnerWalkInTransactionType | null | undefined
): OwnerWalkInTransactionType | null {
  if (type === null || type === undefined) return null;
  if (!(ADMIN_WALK_IN_TRANSACTION_TYPES as readonly string[]).includes(type)) {
    throw {
      kind: 'invalid_argument',
      message: 'transactionType must be deposit, withdrawal, or purchase.',
    } satisfies AdminWalkInError;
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
    } satisfies AdminWalkInError;
  }
  return trimmed;
}

function assertDateRange(fromDate: string | null, toDate: string | null): void {
  if (fromDate && toDate && fromDate > toDate) {
    throw {
      kind: 'invalid_argument',
      message: 'fromDate must be on or before toDate.',
    } satisfies AdminWalkInError;
  }
  if (fromDate && toDate) {
    const start = Date.parse(`${fromDate}T00:00:00Z`);
    const end = Date.parse(`${toDate}T00:00:00Z`);
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      const spanDays = Math.floor((end - start) / 86_400_000) + 1;
      if (spanDays > MAX_ADMIN_WALK_IN_DATE_RANGE_DAYS) {
        throw {
          kind: 'invalid_argument',
          message: `Date range cannot exceed ${MAX_ADMIN_WALK_IN_DATE_RANGE_DAYS} days.`,
        } satisfies AdminWalkInError;
      }
    }
  }
}

/**
 * Super Admin: one page of `listAdminWalkInRecords`.
 * Always sends selected businessId — never Owner session scope.
 */
export async function listAdminWalkInRecordsPage(
  input: ListAdminWalkInRecordsInput
): Promise<ListAdminWalkInRecordsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = requireBusinessId(input.businessId);
    const transactionType = normalizeOptionalTransactionType(
      input.transactionType
    );
    const fromDate = normalizeOptionalCivilDate(input.fromDate, 'fromDate');
    const toDate = normalizeOptionalCivilDate(input.toDate, 'toDate');
    assertDateRange(fromDate, toDate);

    const payload: Record<string, unknown> = {
      businessId,
      pageSize: clampPageSize(input.pageSize),
    };
    if (transactionType !== null) payload.transactionType = transactionType;
    if (fromDate !== null) payload.fromDate = fromDate;
    if (toDate !== null) payload.toDate = toDate;
    if (input.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminWalkInRecords'
    );
    const result = await callable(payload);
    return parseListAdminWalkInRecordsResponse(result.data);
  } catch (err) {
    throw mapAdminWalkInError(err);
  }
}

/** Super Admin: `getAdminWalkInRecord` by businessId + walkInId. */
export async function getAdminWalkInRecord(
  input: GetAdminWalkInRecordInput
): Promise<GetAdminWalkInRecordResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = requireBusinessId(input.businessId);
    const walkInId = input.walkInId.trim();
    if (!ADMIN_WALK_IN_ID_PATTERN.test(walkInId)) {
      throw {
        kind: 'invalid_argument',
        message: 'walkInId must match TB-WLK-######…',
      } satisfies AdminWalkInError;
    }

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminWalkInRecord'
    );
    const result = await callable({ businessId, walkInId });
    return parseGetAdminWalkInRecordResponse(result.data);
  } catch (err) {
    throw mapAdminWalkInError(err);
  }
}
