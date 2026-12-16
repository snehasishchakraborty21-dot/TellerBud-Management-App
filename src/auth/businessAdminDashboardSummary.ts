import type {
  BusinessAdminDashboardSummary,
  BusinessAdminDashboardSummaryError,
  BusinessAdminDashboardSummaryErrorKind,
  DashboardCount,
  DashboardCountState,
  GetBusinessAdminDashboardSummaryResponse,
} from '../types/businessAdminDashboardSummary';
import { DASHBOARD_COUNT_STATES } from '../types/businessAdminDashboardSummary';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function isDashboardCountState(value: string): value is DashboardCountState {
  return (DASHBOARD_COUNT_STATES as readonly string[]).includes(value);
}

/**
 * Strict DashboardCount parse.
 * complete → non-negative integer count (including 0); reason cleared.
 * unavailable → count null (never 0); reason optional string.
 */
export function parseDashboardCount(value: unknown): DashboardCount | null {
  const root = asRecord(value);
  if (!root) return null;

  const stateRaw = asTrimmedString(root.state);
  if (!stateRaw || !isDashboardCountState(stateRaw)) return null;

  if (stateRaw === 'complete') {
    if (
      typeof root.count !== 'number' ||
      !Number.isSafeInteger(root.count) ||
      root.count < 0
    ) {
      return null;
    }
    return {
      state: 'complete',
      count: root.count,
      reason: null,
    };
  }

  // unavailable — never treat a numeric payload as a displayable count
  return {
    state: 'unavailable',
    count: null,
    reason: readNullableString(root.reason),
  };
}

/**
 * Registered Agent staff is a non-negative integer on the backend.
 * A DashboardCount object is accepted when the backend supplies completeness.
 */
export function parseRegisteredAgentCount(value: unknown): DashboardCount | null {
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) return null;
    return { state: 'complete', count: value, reason: null };
  }
  return parseDashboardCount(value);
}

export function businessAdminDashboardSummaryErrorMessage(
  kind: BusinessAdminDashboardSummaryErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view the dashboard summary.';
    case 'permission':
      return 'This account is not authorised to view the Business Admin dashboard summary.';
    case 'not_found':
      return 'Dashboard summary was not found for this Business Admin.';
    case 'invalid_argument':
      return 'Invalid dashboard summary request.';
    case 'failed_precondition':
      return 'Dashboard summary cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Dashboard summary is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load the dashboard summary right now. Please try again.';
  }
}

export function mapBusinessAdminDashboardSummaryError(
  err: unknown
): BusinessAdminDashboardSummaryError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminDashboardSummaryError).message === 'string'
  ) {
    return err as BusinessAdminDashboardSummaryError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: businessAdminDashboardSummaryErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminDashboardSummaryErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminDashboardSummaryErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminDashboardSummaryErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminDashboardSummaryErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: businessAdminDashboardSummaryErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminDashboardSummaryErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

export function parseBusinessAdminDashboardSummary(
  value: unknown
): BusinessAdminDashboardSummary | null {
  const root = asRecord(value);
  if (!root) return null;

  const registeredAgentCount = parseRegisteredAgentCount(
    root.registeredAgentCount
  );
  const openAttendanceShifts = parseDashboardCount(root.openWorkShiftCount);
  const assignedCashPickup = parseDashboardCount(
    root.assignedCashPickupAgentAssignedCount
  );
  const cashFloatPendingReview = parseDashboardCount(
    root.ownerCashFloatPendingReviewCount
  );
  const cashFloatAwaitingAgentReceipt = parseDashboardCount(
    root.ownerCashFloatOwnerFulfilledCount
  );
  const peerLiquiditySearching = parseDashboardCount(
    root.peerCashFloatSearchingCount
  );
  const peerLiquidityMatched = parseDashboardCount(
    root.peerCashFloatMatchedCount
  );
  const peerLiquidityInProgress = parseDashboardCount(
    root.peerCashFloatInProgressCount
  );

  if (
    !registeredAgentCount ||
    !openAttendanceShifts ||
    !assignedCashPickup ||
    !cashFloatPendingReview ||
    !cashFloatAwaitingAgentReceipt ||
    !peerLiquiditySearching ||
    !peerLiquidityMatched ||
    !peerLiquidityInProgress
  ) {
    return null;
  }

  return {
    businessId: '',
    businessName: null,
    accountStatus: null,
    registeredAgentCount,
    openAttendanceShifts,
    assignedCashPickup,
    cashFloatPendingReview,
    cashFloatAwaitingAgentReceipt,
    peerLiquiditySearching,
    peerLiquidityMatched,
    peerLiquidityInProgress,
  };
}

export function parseGetBusinessAdminDashboardSummaryResponse(
  data: unknown
): GetBusinessAdminDashboardSummaryResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminDashboardSummary response.',
    } satisfies BusinessAdminDashboardSummaryError;
  }
  const summary = parseBusinessAdminDashboardSummary(root.summary);
  if (!summary) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminDashboardSummary response.',
    } satisfies BusinessAdminDashboardSummaryError;
  }
  return { summary };
}

/** Display helper for complete counts — never invent 0 for unavailable. */
export function dashboardCountDisplayValue(
  count: DashboardCount
): number | null {
  if (count.state !== 'complete') return null;
  return count.count;
}

export const LIVE_BA_DASHBOARD_SCOPE_NOTE =
  'Live Business Admin dashboard shows only counts from getBusinessAdminDashboardSummary. Prototype wallet, trading capital, fees, revenue, online Agents, Mobile Money settlement, financial EOD, and today’s transactions stay unavailable.';

export const LIVE_BA_DASHBOARD_COUNT_SCOPE_NOTES = {
  registeredAgentCount:
    'Registered Agent staff for this Business — not Agents online or available.',
  openAttendanceShifts:
    'Open Agent work shifts (attendance). This is not an online-presence count.',
  assignedCashPickup:
    'Cash Pickup requests in agent_assigned for this Business. Unassigned “Finding an Agent” requests are not included.',
  cashFloatPendingReview:
    'Owner Cash / Float requests pending review. This card is not a page total of every Cash / Float status.',
  cashFloatAwaitingAgentReceipt:
    'Owner fulfilment reported and awaiting Agent receipt (owner_fulfilled). Not Completed.',
  peerLiquiditySearching:
    'Agent-to-Agent Liquidity requests from this Business that are searching.',
  peerLiquidityMatched:
    'Agent-to-Agent Liquidity requests from this Business that are matched.',
  peerLiquidityInProgress:
    'Agent-to-Agent Liquidity requests from this Business that are in progress.',
} as const;
