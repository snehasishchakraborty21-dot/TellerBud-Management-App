import type {
  AdminDashboardMetric,
  AdminDashboardSummary,
  AdminDashboardSummaryError,
  AdminDashboardSummaryErrorKind,
  GetAdminDashboardSummaryResponse,
} from '../types/adminDashboardSummary';
import { ADMIN_DASHBOARD_SUMMARY_KEYS } from '../types/adminDashboardSummary';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readRequiredString(value: unknown, field: string): string {
  const trimmed = asTrimmedString(value);
  if (!trimmed) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Dashboard Summary field: ${field}.`,
    } satisfies AdminDashboardSummaryError;
  }
  return trimmed;
}

export function adminDashboardSummaryErrorMessage(
  kind: AdminDashboardSummaryErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view the dashboard summary.';
    case 'permission':
      return 'This account is not authorised to view the Super Admin dashboard summary.';
    case 'invalid_argument':
      return 'Invalid dashboard summary request.';
    case 'failed_precondition':
      return 'Dashboard summary cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Dashboard summary is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load the dashboard summary right now.';
  }
}

export function mapAdminDashboardSummaryError(
  err: unknown
): AdminDashboardSummaryError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminDashboardSummaryError).message === 'string'
  ) {
    return err as AdminDashboardSummaryError;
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
      message: adminDashboardSummaryErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminDashboardSummaryErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminDashboardSummaryErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'failed-precondition' ||
    normalized === 'failed_precondition'
  ) {
    return {
      kind: 'failed_precondition',
      message:
        messageFromServer.trim() ||
        adminDashboardSummaryErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted'
  ) {
    return {
      kind: 'service_unavailable',
      message: adminDashboardSummaryErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message:
      messageFromServer.trim() || adminDashboardSummaryErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

/**
 * Strict AdminDashboardMetric parse.
 * complete → non-negative safe integer count (including 0) + definition.
 * unavailable → reason only; never invent count 0.
 */
export function parseAdminDashboardMetric(
  value: unknown,
  field: string
): AdminDashboardMetric {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Dashboard Summary field: ${field}.`,
    } satisfies AdminDashboardSummaryError;
  }

  const state = asTrimmedString(row.state);
  if (state === 'complete') {
    if (
      typeof row.count !== 'number' ||
      !Number.isSafeInteger(row.count) ||
      row.count < 0
    ) {
      throw {
        kind: 'invalid_argument',
        message: `Invalid Admin Dashboard Summary field: ${field}.count.`,
      } satisfies AdminDashboardSummaryError;
    }
    return {
      state: 'complete',
      count: row.count,
      definition: readRequiredString(row.definition, `${field}.definition`),
    };
  }

  if (state === 'unavailable') {
    if (row.count !== undefined && row.count !== null) {
      throw {
        kind: 'invalid_argument',
        message: `Unavailable ${field} must not invent a count.`,
      } satisfies AdminDashboardSummaryError;
    }
    return {
      state: 'unavailable',
      reason: readRequiredString(row.reason, `${field}.reason`),
    };
  }

  throw {
    kind: 'invalid_argument',
    message: `Invalid Admin Dashboard Summary field: ${field}.state.`,
  } satisfies AdminDashboardSummaryError;
}

export function parseAdminDashboardSummary(
  value: unknown
): AdminDashboardSummary {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminDashboardSummary response.',
    } satisfies AdminDashboardSummaryError;
  }

  const summary = {} as AdminDashboardSummary;
  for (const key of ADMIN_DASHBOARD_SUMMARY_KEYS) {
    summary[key] = parseAdminDashboardMetric(row[key], key);
  }
  return summary;
}

export function parseGetAdminDashboardSummaryResponse(
  value: unknown
): GetAdminDashboardSummaryResponse {
  const row = asRecord(value);
  if (!row) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminDashboardSummary response.',
    } satisfies AdminDashboardSummaryError;
  }
  return {
    summary: parseAdminDashboardSummary(row.summary),
  };
}

/** Display helper — number only when complete; never invent 0 for unavailable. */
export function adminDashboardMetricDisplayValue(
  metric: AdminDashboardMetric
): number | null {
  if (metric.state !== 'complete') return null;
  return metric.count;
}

export const LIVE_ADMIN_DASHBOARD_SCOPE_NOTE =
  'Live Super Admin dashboard shows only exact saved-status counts from getAdminDashboardSummary. Platform Agent totals, online Agents, wallet balances, withdrawals, fees/revenue, provider settlement, matching countdowns, today’s transactions, and Cash Pickup “requires attention” stay unavailable.';

export const LIVE_ADMIN_DASHBOARD_EXPIRED_NOTE =
  'Expired means stored status=expired. An awaiting_agent request past its acceptance deadline is not counted as expired.';

export const LIVE_ADMIN_DASHBOARD_ASSIGNED_NOTE =
  'Agent-assigned is the stored request status agent_assigned. It is not a “requires attention” decision.';

export const LIVE_ADMIN_DASHBOARD_PAGE_TOTAL_NOTE =
  'A dashboard count is an exact equality aggregation. It is not the total of one paginated directory page.';
