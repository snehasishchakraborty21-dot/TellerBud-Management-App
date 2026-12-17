import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminEndOfDayError,
  parseGetBusinessAdminEndOfDayClosureResponse,
  parseListBusinessAdminEndOfDayClosuresResponse,
} from '../auth/businessAdminEndOfDay';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AgentWorkShiftStatus,
  BusinessAdminEndOfDayError,
  GetBusinessAdminEndOfDayClosureResponse,
  ListBusinessAdminEndOfDayClosuresInput,
  ListBusinessAdminEndOfDayClosuresResponse,
} from '../types/businessAdminEndOfDay';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  BA_END_OF_DAY_BUSINESS_DATE_PATTERN,
  DEFAULT_BA_END_OF_DAY_PAGE_SIZE,
  MAX_BA_END_OF_DAY_PAGE_SIZE,
} from '../types/businessAdminEndOfDay';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent attendance shifts require a live Business Admin session.',
    } satisfies BusinessAdminEndOfDayError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view agent attendance shifts.',
      code: 'unauthenticated',
    } satisfies BusinessAdminEndOfDayError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_END_OF_DAY_PAGE_SIZE, 1),
    MAX_BA_END_OF_DAY_PAGE_SIZE
  );
}

function assertCalendarDate(businessDate: string): string {
  const trimmed = businessDate.trim();
  const match = BA_END_OF_DAY_BUSINESS_DATE_PATTERN.exec(trimmed);
  if (!match) {
    throw {
      kind: 'invalid_argument',
      message: 'businessDate must be YYYY-MM-DD.',
    } satisfies BusinessAdminEndOfDayError;
  }
  const year = Number(trimmed.slice(0, 4));
  const month = Number(trimmed.slice(5, 7));
  const day = Number(trimmed.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'businessDate must be a valid Africa/Lusaka calendar date.',
    } satisfies BusinessAdminEndOfDayError;
  }
  return trimmed;
}

function normalizeOptionalAgentPublicId(
  agentPublicId: string | null | undefined
): string | null {
  if (agentPublicId === null || agentPublicId === undefined) return null;
  const trimmed = agentPublicId.trim();
  if (!trimmed) return null;
  if (!AGENT_PUBLIC_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'agentPublicId must be a TB-AGT-###### id.',
    } satisfies BusinessAdminEndOfDayError;
  }
  return trimmed;
}

function normalizeOptionalAttendanceStatus(
  attendanceStatus: AgentWorkShiftStatus | null | undefined
): AgentWorkShiftStatus | null {
  if (attendanceStatus === null || attendanceStatus === undefined) return null;
  if (
    attendanceStatus !== AGENT_WORK_SHIFT_STATUS_OPEN &&
    attendanceStatus !== AGENT_WORK_SHIFT_STATUS_COMPLETED
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'attendanceStatus must be open_shift or completed_shift.',
    } satisfies BusinessAdminEndOfDayError;
  }
  return attendanceStatus;
}

function assertClosureId(closureId: string): string {
  const trimmed = closureId.trim();
  if (!trimmed || !AGENT_WORK_SHIFT_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'closureId is invalid.',
    } satisfies BusinessAdminEndOfDayError;
  }
  return trimmed;
}

/**
 * Business Admin: one page of `listBusinessAdminEndOfDayClosures`.
 * Callable region is us-central1 via getFirebaseFunctions().
 * Never sends businessId.
 */
export async function listBusinessAdminEndOfDayClosuresPage(
  input: ListBusinessAdminEndOfDayClosuresInput
): Promise<ListBusinessAdminEndOfDayClosuresResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      businessDate: assertCalendarDate(input.businessDate),
      pageSize: clampPageSize(input.pageSize),
    };
    const agentPublicId = normalizeOptionalAgentPublicId(input.agentPublicId);
    if (agentPublicId !== null) payload.agentPublicId = agentPublicId;
    const attendanceStatus = normalizeOptionalAttendanceStatus(
      input.attendanceStatus
    );
    if (attendanceStatus !== null) payload.attendanceStatus = attendanceStatus;
    if (input.pageToken) payload.pageToken = input.pageToken.trim();

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminEndOfDayClosures'
    );
    const result = await callable(payload);
    return parseListBusinessAdminEndOfDayClosuresResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminEndOfDayError(err);
  }
}

/** Business Admin: `getBusinessAdminEndOfDayClosure` by closureId only. */
export async function getBusinessAdminEndOfDayClosure(
  closureId: string
): Promise<GetBusinessAdminEndOfDayClosureResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = assertClosureId(closureId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminEndOfDayClosure'
    );
    const result = await callable({ closureId: id });
    return parseGetBusinessAdminEndOfDayClosureResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminEndOfDayError(err);
  }
}
