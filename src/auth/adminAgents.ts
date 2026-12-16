import type {
  AdminAgentAccountStatus,
  AdminAgentOpenShiftSummary,
  AdminAgentView,
  AdminAgentsError,
  AdminAgentsErrorKind,
  GetAdminAgentResponse,
  ListAdminAgentsResponse,
} from '../types/adminAgents';
import {
  ADMIN_AGENT_ACCOUNT_STATUSES,
  ADMIN_AGENT_PUBLIC_ID_PATTERN,
  ADMIN_AGENT_STATUS_ACTIVE,
  ADMIN_AGENT_STATUS_INACTIVE,
  ADMIN_AGENT_STATUS_SUSPENDED,
  ADMIN_BUSINESS_ID_PATTERN,
} from '../types/adminAgents';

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

function isAccountStatus(value: string): value is AdminAgentAccountStatus {
  return (ADMIN_AGENT_ACCOUNT_STATUSES as readonly string[]).includes(value);
}

function readNullableBoolean(value: unknown): boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  return null;
}

export function assertAdminAgentsBusinessId(businessId: string): string {
  const id = businessId.trim();
  if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a TB-BIZ-###### Business id.',
    } satisfies AdminAgentsError;
  }
  return id;
}

export function assertAdminAgentsPublicAgentId(publicAgentId: string): string {
  const id = publicAgentId.trim();
  if (!ADMIN_AGENT_PUBLIC_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'publicAgentId must be a TB-AGT-###### Agent staff id.',
    } satisfies AdminAgentsError;
  }
  return id;
}

export function adminAgentsErrorMessage(kind: AdminAgentsErrorKind): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Super Admin to view Agents for a selected Business.';
    case 'permission':
      return 'This account is not authorised to view Agents for the selected Business.';
    case 'not_found':
      return 'Agent was not found for the selected Business.';
    case 'invalid_argument':
      return 'Invalid Agent request.';
    case 'failed_precondition':
      return 'Agent cannot be loaded in its current state. Refresh and try again.';
    case 'service_unavailable':
      return 'Agents are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Agents right now. Please try again.';
  }
}

export function mapAdminAgentsError(err: unknown): AdminAgentsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminAgentsError).message === 'string'
  ) {
    return err as AdminAgentsError;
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
      message: adminAgentsErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminAgentsErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: adminAgentsErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminAgentsErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminAgentsErrorMessage('failed_precondition'),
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
      message: adminAgentsErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminAgentsErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseOpenShift(value: unknown): AdminAgentOpenShiftSummary | null {
  if (value === null || value === undefined) return null;
  const root = asRecord(value);
  if (!root) return null;
  const shiftId = asTrimmedString(root.shiftId);
  const startedAt = asTrimmedString(root.startedAt);
  const businessDate = asTrimmedString(root.businessDate);
  const storeId = asTrimmedString(root.storeId);
  const boothId = asTrimmedString(root.boothId);
  if (!shiftId || !startedAt || !businessDate || !storeId || !boothId) {
    return null;
  }
  return {
    shiftId,
    startedAt,
    businessDate,
    storeId,
    boothId,
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    servicePointName: readNullableString(root.servicePointName),
  };
}

export function parseAdminAgentView(value: unknown): AdminAgentView | null {
  const root = asRecord(value);
  if (!root) return null;

  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!ADMIN_AGENT_PUBLIC_ID_PATTERN.test(publicAgentId)) return null;

  const displayName = asTrimmedString(root.displayName);
  if (!displayName) return null;

  const accountStatus = asTrimmedString(root.accountStatus);
  if (!isAccountStatus(accountStatus)) return null;

  if (typeof root.authProvisioned !== 'boolean') return null;

  return {
    publicAgentId,
    displayName,
    accountStatus,
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    authProvisioned: root.authProvisioned,
    createdAt: readNullableString(root.createdAt),
    availabilityPreference: readNullableBoolean(root.availabilityPreference),
    availabilityUpdatedAt: readNullableString(root.availabilityUpdatedAt),
    effectiveAvailable: readNullableBoolean(root.effectiveAvailable),
    openShift: parseOpenShift(root.openShift),
  };
}

export function parseListAdminAgentsResponse(
  data: unknown
): ListAdminAgentsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.agents)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminAgents response.',
    } satisfies AdminAgentsError;
  }
  const agents: AdminAgentView[] = [];
  for (const item of root.agents) {
    const mapped = parseAdminAgentView(item);
    if (mapped) agents.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { agents, nextPageToken };
}

export function parseGetAdminAgentResponse(
  data: unknown
): GetAdminAgentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminAgent response.',
    } satisfies AdminAgentsError;
  }
  const agent = parseAdminAgentView(root.agent);
  if (!agent) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminAgent response.',
    } satisfies AdminAgentsError;
  }
  return { agent };
}

export function adminAgentAccountStatusLabel(
  status: AdminAgentAccountStatus
): string {
  switch (status) {
    case ADMIN_AGENT_STATUS_ACTIVE:
      return 'Active';
    case ADMIN_AGENT_STATUS_INACTIVE:
      return 'Inactive';
    case ADMIN_AGENT_STATUS_SUSPENDED:
      return 'Suspended';
    default:
      return status;
  }
}

/** Preference label — null is Unavailable, never Offline. */
export function adminAgentAvailabilityPreferenceLabel(
  preference: boolean | null
): string {
  if (preference === null) return 'Unavailable';
  return preference ? 'Prefers Online' : 'Prefers Offline';
}

/**
 * Effective availability for new offers.
 * null → Unavailable (not Offline).
 */
export function adminAgentEffectiveAvailabilityLabel(
  effectiveAvailable: boolean | null
): string {
  if (effectiveAvailable === null) return 'Unavailable';
  return effectiveAvailable
    ? 'Available for new offers'
    : 'Not available for new offers';
}

export function formatAdminAgentCurrentPlacement(agent: AdminAgentView): string {
  if (!agent.storeId && !agent.boothId) return 'No current store/booth';
  const store = agent.storeName?.trim() || agent.storeId || 'Store';
  const booth = agent.boothName?.trim() || agent.boothId || 'Booth';
  return `${store} · ${booth}`;
}

export function formatAdminAgentOpenShiftPlacement(
  openShift: AdminAgentOpenShiftSummary
): string {
  const store = openShift.storeName?.trim() || openShift.storeId;
  const booth = openShift.boothName?.trim() || openShift.boothId;
  const parts = [`Started ${openShift.startedAt}`, store, booth];
  if (openShift.servicePointName?.trim()) {
    parts.push(openShift.servicePointName.trim());
  }
  return parts.join(' · ');
}

export const LIVE_ADMIN_AGENTS_SCOPE_LABEL =
  'Agents for an explicitly selected Business';

export const LIVE_ADMIN_AGENTS_BUSINESS_GATE_NOTE =
  'Select a Business from the Super Admin directory before loading Agents. Business is never inferred from the Agent URL alone.';

export const LIVE_ADMIN_AGENTS_OPEN_SHIFT_NOTE =
  'Open shift booth is the attendance snapshot saved at shift start — not the current store/booth assignment.';

export const LIVE_ADMIN_AGENTS_EFFECTIVE_NOTE =
  '“Available for new offers” means effectiveAvailable is true. It does not mean the Agent is logged in, checked in, or on an active Pickup.';

export const LIVE_ADMIN_AGENTS_HISTORY_UNAVAILABLE_NOTE =
  'Operational history, active Cash Pickup, Walk-In, fees, earnings, and wallet positions are unavailable on this profile. There is no scoped Agent-history Firebase contract here — use Completed Transactions for authorized completed reads where available. Do not infer historical work from current placement.';
