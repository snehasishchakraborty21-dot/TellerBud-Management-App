import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminAgentWorkShiftError,
  parseGetBusinessAdminAgentWorkShiftResponse,
  parseListBusinessAdminAgentWorkShiftsResponse,
} from '../auth/businessAdminAgentWorkShift';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AgentWorkShiftStatus,
  BusinessAdminAgentWorkShiftError,
  BusinessAdminAgentWorkShiftView,
  GetBusinessAdminAgentWorkShiftResponse,
  ListBusinessAdminAgentWorkShiftsInput,
  ListBusinessAdminAgentWorkShiftsResponse,
} from '../types/businessAdminAgentWorkShift';
import {
  AGENT_PUBLIC_ID_PATTERN,
  AGENT_WORK_SHIFT_ID_PATTERN,
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  BA_WORK_SHIFT_BUSINESS_DATE_PATTERN,
  DEFAULT_BA_WORK_SHIFT_PAGE_SIZE,
  MAX_BA_WORK_SHIFT_PAGE_SIZE,
} from '../types/businessAdminAgentWorkShift';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Attendance shifts require a live Business Admin session.',
    } satisfies BusinessAdminAgentWorkShiftError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to view Agent attendance shifts.',
      code: 'unauthenticated',
    } satisfies BusinessAdminAgentWorkShiftError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_WORK_SHIFT_PAGE_SIZE, 1),
    MAX_BA_WORK_SHIFT_PAGE_SIZE
  );
}

function assertShiftId(shiftId: string): string {
  const trimmed = shiftId.trim();
  if (!trimmed || !AGENT_WORK_SHIFT_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'shiftId format is invalid.',
    } satisfies BusinessAdminAgentWorkShiftError;
  }
  return trimmed;
}

function normalizeOptionalBusinessDate(
  businessDate: string | null | undefined
): string | null {
  if (businessDate === null || businessDate === undefined) return null;
  const trimmed = businessDate.trim();
  if (!trimmed) return null;
  if (!BA_WORK_SHIFT_BUSINESS_DATE_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessDate must be YYYY-MM-DD.',
    } satisfies BusinessAdminAgentWorkShiftError;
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
    } satisfies BusinessAdminAgentWorkShiftError;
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
    } satisfies BusinessAdminAgentWorkShiftError;
  }
  return status;
}

/**
 * Business Admin: one page of `listBusinessAdminAgentWorkShifts`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner work-shift callables.
 */
export async function listBusinessAdminAgentWorkShiftsPage(
  input?: ListBusinessAdminAgentWorkShiftsInput
): Promise<ListBusinessAdminAgentWorkShiftsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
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
      'listBusinessAdminAgentWorkShifts'
    );
    const result = await callable(payload);
    return parseListBusinessAdminAgentWorkShiftsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminAgentWorkShiftError(err);
  }
}

/**
 * Walks nextPageToken until exhausted for KPI counts only.
 */
export async function listAllBusinessAdminAgentWorkShifts(input?: {
  businessDate?: string | null;
  agentPublicId?: string | null;
  status?: AgentWorkShiftStatus | null;
  pageSize?: number;
}): Promise<BusinessAdminAgentWorkShiftView[]> {
  const shifts: BusinessAdminAgentWorkShiftView[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessAdminAgentWorkShiftsPage({
      businessDate: input?.businessDate,
      agentPublicId: input?.agentPublicId,
      status: input?.status,
      pageSize: input?.pageSize ?? MAX_BA_WORK_SHIFT_PAGE_SIZE,
      pageToken,
    });
    shifts.push(...page.shifts);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return shifts;
}

/** Business Admin: `getBusinessAdminAgentWorkShift` by shiftId only. */
export async function getBusinessAdminAgentWorkShift(
  shiftId: string
): Promise<GetBusinessAdminAgentWorkShiftResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = assertShiftId(shiftId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminAgentWorkShift'
    );
    const result = await callable({ shiftId: id });
    return parseGetBusinessAdminAgentWorkShiftResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminAgentWorkShiftError(err);
  }
}
