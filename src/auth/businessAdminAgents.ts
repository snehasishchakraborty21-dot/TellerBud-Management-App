import type {
  BusinessAdminAgentAccountStatus,
  BusinessAdminAgentOpenShiftSummary,
  BusinessAdminAgentView,
  BusinessAdminAgentsError,
  BusinessAdminAgentsErrorKind,
  GetBusinessAdminAgentResponse,
  ListBusinessAdminAgentsResponse,
} from '../types/businessAdminAgents';
import {
  BA_AGENT_ACCOUNT_STATUSES,
  BA_AGENT_PUBLIC_ID_PATTERN,
  BA_AGENT_STATUS_ACTIVE,
  BA_AGENT_STATUS_INACTIVE,
  BA_AGENT_STATUS_SUSPENDED,
} from '../types/businessAdminAgents';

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

function isAccountStatus(
  value: string
): value is BusinessAdminAgentAccountStatus {
  return (BA_AGENT_ACCOUNT_STATUSES as readonly string[]).includes(value);
}

function readNullableBoolean(value: unknown): boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  return null;
}

export function businessAdminAgentsErrorMessage(
  kind: BusinessAdminAgentsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view Agents.';
    case 'permission':
      return 'This account is not authorised to view Agents for this Business.';
    case 'not_found':
      return 'Agent was not found for this Business Admin.';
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

export function mapBusinessAdminAgentsError(
  err: unknown
): BusinessAdminAgentsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminAgentsError).message === 'string'
  ) {
    return err as BusinessAdminAgentsError;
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
      message: businessAdminAgentsErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessAdminAgentsErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessAdminAgentsErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessAdminAgentsErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessAdminAgentsErrorMessage('failed_precondition'),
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
      message: businessAdminAgentsErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessAdminAgentsErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseOpenShift(
  value: unknown
): BusinessAdminAgentOpenShiftSummary | null {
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

export function parseBusinessAdminAgentView(
  value: unknown
): BusinessAdminAgentView | null {
  const root = asRecord(value);
  if (!root) return null;

  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!BA_AGENT_PUBLIC_ID_PATTERN.test(publicAgentId)) return null;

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

export function parseListBusinessAdminAgentsResponse(
  data: unknown
): ListBusinessAdminAgentsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.agents)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessAdminAgents response.',
    } satisfies BusinessAdminAgentsError;
  }
  const agents: BusinessAdminAgentView[] = [];
  for (const item of root.agents) {
    const mapped = parseBusinessAdminAgentView(item);
    if (mapped) agents.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { agents, nextPageToken };
}

export function parseGetBusinessAdminAgentResponse(
  data: unknown
): GetBusinessAdminAgentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminAgent response.',
    } satisfies BusinessAdminAgentsError;
  }
  const agent = parseBusinessAdminAgentView(root.agent);
  if (!agent) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminAgent response.',
    } satisfies BusinessAdminAgentsError;
  }
  return { agent };
}

export function baAgentAccountStatusLabel(
  status: BusinessAdminAgentAccountStatus
): string {
  switch (status) {
    case BA_AGENT_STATUS_ACTIVE:
      return 'Active';
    case BA_AGENT_STATUS_INACTIVE:
      return 'Inactive';
    case BA_AGENT_STATUS_SUSPENDED:
      return 'Suspended';
    default:
      return status;
  }
}

/** Preference label — null is unavailable data, never Offline. */
export function baAgentAvailabilityPreferenceLabel(
  preference: boolean | null
): string {
  if (preference === null) return 'Unavailable';
  return preference ? 'Prefers Online' : 'Prefers Offline';
}

/**
 * Effective availability for new offers.
 * true → “Available for new offers”; false → not available;
 * null → Unavailable (not Offline).
 */
export function baAgentEffectiveAvailabilityLabel(
  effectiveAvailable: boolean | null
): string {
  if (effectiveAvailable === null) return 'Unavailable';
  return effectiveAvailable
    ? 'Available for new offers'
    : 'Not available for new offers';
}

export function formatBaAgentCurrentPlacement(
  agent: BusinessAdminAgentView
): string {
  if (!agent.storeId && !agent.boothId) return 'No current store/booth';
  const store = agent.storeName?.trim() || agent.storeId || 'Store';
  const booth = agent.boothName?.trim() || agent.boothId || 'Booth';
  return `${store} · ${booth}`;
}

export function formatBaAgentOpenShiftPlacement(
  openShift: BusinessAdminAgentOpenShiftSummary
): string {
  const store = openShift.storeName?.trim() || openShift.storeId;
  const booth = openShift.boothName?.trim() || openShift.boothId;
  const parts = [`Started ${openShift.startedAt}`, store, booth];
  if (openShift.servicePointName?.trim()) {
    parts.push(openShift.servicePointName.trim());
  }
  return parts.join(' · ');
}

export const LIVE_BA_AGENTS_SCOPE_LABEL =
  'Agents on your Business Admin roster';

export const LIVE_BA_AGENTS_OPEN_SHIFT_NOTE =
  'Open shift booth is the attendance snapshot saved at shift start — not the current store/booth assignment.';

export const LIVE_BA_AGENTS_EFFECTIVE_NOTE =
  '“Available for new offers” means effectiveAvailable is true. It does not mean the Agent is logged in, checked in, or on an active Pickup. Missing Agent-account facts show as Unavailable, not Offline.';
