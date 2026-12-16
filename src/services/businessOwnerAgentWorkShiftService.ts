import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerAgentWorkShiftError,
  parseGetBusinessOwnerAgentWorkShiftResponse,
  parseListBusinessOwnerAgentWorkShiftsResponse,
} from '../auth/businessOwnerAgentWorkShift';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AgentWorkShiftStatus,
  BusinessOwnerAgentWorkShiftError,
  BusinessOwnerAgentWorkShiftView,
  GetBusinessOwnerAgentWorkShiftResponse,
  ListBusinessOwnerAgentWorkShiftsInput,
  ListBusinessOwnerAgentWorkShiftsResponse,
} from '../types/businessOwnerAgentWorkShift';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE,
  MAX_OWNER_WORK_SHIFT_PAGE_SIZE,
  OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN,
} from '../types/businessOwnerAgentWorkShift';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Attendance shifts require a live Business Owner session.',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to view Agent attendance shifts.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_WORK_SHIFT_PAGE_SIZE, 1),
    MAX_OWNER_WORK_SHIFT_PAGE_SIZE
  );
}

function assertShiftId(shiftId: string): string {
  const trimmed = shiftId.trim();
  if (!trimmed || !AGENT_WORK_SHIFT_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'shiftId format is invalid.',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  return trimmed;
}

function normalizeOptionalBusinessDate(
  businessDate: string | null | undefined
): string | null {
  if (businessDate === null || businessDate === undefined) return null;
  const trimmed = businessDate.trim();
  if (!trimmed) return null;
  if (!OWNER_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessDate must be YYYY-MM-DD.',
    } satisfies BusinessOwnerAgentWorkShiftError;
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
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  return trimmed;
}

function normalizeOptionalStatus(
  status: AgentWorkShiftStatus | null | undefined
): AgentWorkShiftStatus | null {
  if (status === null || status === undefined) return null;
  if (
    status !== AGENT_WORK_SHIFT_STATUS_OPEN &&
    status !== AGENT_WORK_SHIFT_STATUS_COMPLETED
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be open_shift or completed_shift.',
    } satisfies BusinessOwnerAgentWorkShiftError;
  }
  return status;
}

/**
 * Business Owner: one page of `listBusinessOwnerAgentWorkShifts`.
 * Never sends businessId — scope is server-owned from the Owner session.
 */
export async function listBusinessOwnerAgentWorkShiftsPage(
  input?: ListBusinessOwnerAgentWorkShiftsInput
): Promise<ListBusinessOwnerAgentWorkShiftsResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const businessDate = normalizeOptionalBusinessDate(input?.businessDate);
    if (businessDate !== null) payload.businessDate = businessDate;
    const agentPublicId = normalizeOptionalAgentPublicId(input?.agentPublicId);
    if (agentPublicId !== null) payload.agentPublicId = agentPublicId;
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerAgentWorkShifts'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerAgentWorkShiftsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerAgentWorkShiftError(err);
  }
}

/**
 * Walks nextPageToken until exhausted. Use only when a displayed count
 * requires a complete result set — not for table pagination.
 */
export async function listAllBusinessOwnerAgentWorkShifts(input?: {
  businessDate?: string | null;
  agentPublicId?: string | null;
  status?: AgentWorkShiftStatus | null;
  pageSize?: number;
}): Promise<BusinessOwnerAgentWorkShiftView[]> {
  const shifts: BusinessOwnerAgentWorkShiftView[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessOwnerAgentWorkShiftsPage({
      businessDate: input?.businessDate,
      agentPublicId: input?.agentPublicId,
      status: input?.status,
      pageSize: input?.pageSize ?? MAX_OWNER_WORK_SHIFT_PAGE_SIZE,
      pageToken,
    });
    shifts.push(...page.shifts);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return shifts;
}

/** Business Owner: `getBusinessOwnerAgentWorkShift` by shiftId only. */
export async function getBusinessOwnerAgentWorkShift(
  shiftId: string
): Promise<GetBusinessOwnerAgentWorkShiftResponse> {
  try {
    await assertSignedInOwnerSession();
    const id = assertShiftId(shiftId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerAgentWorkShift'
    );
    const result = await callable({ shiftId: id });
    return parseGetBusinessOwnerAgentWorkShiftResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerAgentWorkShiftError(err);
  }
}
