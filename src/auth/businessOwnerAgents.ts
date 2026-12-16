import type {
  BusinessOwnerAgentOpenShiftSummary,
  BusinessOwnerAgentView,
  BusinessOwnerAgentsError,
  BusinessOwnerAgentsErrorKind,
  GetBusinessOwnerAgentResponse,
  ListBusinessOwnerAgentsResponse,
  OwnerAgentAccountStatus,
} from '../types/businessOwnerAgents';
import {
  OWNER_AGENT_ACCOUNT_STATUSES,
  OWNER_AGENT_PUBLIC_ID_PATTERN,
  OWNER_AGENT_STATUS_ACTIVE,
  OWNER_AGENT_STATUS_INACTIVE,
  OWNER_AGENT_STATUS_SUSPENDED,
} from '../types/businessOwnerAgents';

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

function isAccountStatus(value: string): value is OwnerAgentAccountStatus {
  return (OWNER_AGENT_ACCOUNT_STATUSES as readonly string[]).includes(value);
}

function readNullableBoolean(value: unknown): boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  return null;
}

export function businessOwnerAgentsErrorMessage(
  kind: BusinessOwnerAgentsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view Agents.';
    case 'permission':
      return 'This account is not authorised to view Agents for this Business.';
    case 'not_found':
      return 'Agent was not found for this Business Owner.';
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

export function mapBusinessOwnerAgentsError(
  err: unknown
): BusinessOwnerAgentsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerAgentsError).message === 'string'
  ) {
    return err as BusinessOwnerAgentsError;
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
      message: businessOwnerAgentsErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: businessOwnerAgentsErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    return {
      kind: 'not_found',
      message: businessOwnerAgentsErrorMessage('not_found'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        businessOwnerAgentsErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: businessOwnerAgentsErrorMessage('failed_precondition'),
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
      message: businessOwnerAgentsErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: businessOwnerAgentsErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function parseOpenShift(
  value: unknown
): BusinessOwnerAgentOpenShiftSummary | null {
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

export function parseBusinessOwnerAgentView(
  value: unknown
): BusinessOwnerAgentView | null {
  const root = asRecord(value);
  if (!root) return null;

  const publicAgentId = asTrimmedString(root.publicAgentId);
  if (!OWNER_AGENT_PUBLIC_ID_PATTERN.test(publicAgentId)) return null;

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

export function parseListBusinessOwnerAgentsResponse(
  data: unknown
): ListBusinessOwnerAgentsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.agents)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listBusinessOwnerAgents response.',
    } satisfies BusinessOwnerAgentsError;
  }
  const agents: BusinessOwnerAgentView[] = [];
  for (const item of root.agents) {
    const mapped = parseBusinessOwnerAgentView(item);
    if (mapped) agents.push(mapped);
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return { agents, nextPageToken };
}

export function parseGetBusinessOwnerAgentResponse(
  data: unknown
): GetBusinessOwnerAgentResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerAgent response.',
    } satisfies BusinessOwnerAgentsError;
  }
  const agent = parseBusinessOwnerAgentView(root.agent);
  if (!agent) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getBusinessOwnerAgent response.',
    } satisfies BusinessOwnerAgentsError;
  }
  return { agent };
}

export function ownerAgentAccountStatusLabel(
  status: OwnerAgentAccountStatus
): string {
  switch (status) {
    case OWNER_AGENT_STATUS_ACTIVE:
      return 'Active';
    case OWNER_AGENT_STATUS_INACTIVE:
      return 'Inactive';
    case OWNER_AGENT_STATUS_SUSPENDED:
      return 'Suspended';
    default:
      return status;
  }
}

/** Preference label — null is unavailable data, never Offline. */
export function ownerAgentAvailabilityPreferenceLabel(
  preference: boolean | null
): string {
  if (preference === null) return 'Account data unavailable';
  return preference ? 'Prefers Online' : 'Prefers Offline';
}

/**
 * Effective availability for new offers.
 * true → “Available for new offers”; false → not available;
 * null → unavailable data (not Offline).
 */
export function ownerAgentEffectiveAvailabilityLabel(
  effectiveAvailable: boolean | null
): string {
  if (effectiveAvailable === null) return 'Availability data unavailable';
  return effectiveAvailable
    ? 'Available for new offers'
    : 'Not available for new offers';
}

export function formatOwnerAgentCurrentPlacement(
  agent: BusinessOwnerAgentView
): string {
  if (!agent.storeId && !agent.boothId) return 'No current store/booth';
  const store = agent.storeName?.trim() || agent.storeId || 'Store';
  const booth = agent.boothName?.trim() || agent.boothId || 'Booth';
  return `${store} · ${booth}`;
}

export function formatOwnerAgentOpenShiftPlacement(
  openShift: BusinessOwnerAgentOpenShiftSummary
): string {
  const store = openShift.storeName?.trim() || openShift.storeId;
  const booth = openShift.boothName?.trim() || openShift.boothId;
  const parts = [`Started ${openShift.startedAt}`, store, booth];
  if (openShift.servicePointName?.trim()) {
    parts.push(openShift.servicePointName.trim());
  }
  return parts.join(' · ');
}

export const LIVE_OWNER_AGENTS_SCOPE_LABEL =
  'Agents on your Business roster';

export const LIVE_OWNER_AGENTS_OPEN_SHIFT_NOTE =
  'Open shift booth is the attendance snapshot saved at shift start — not the current store/booth assignment.';

export const LIVE_OWNER_AGENTS_EFFECTIVE_NOTE =
  '“Available for new offers” means effectiveAvailable is true. It does not mean the Agent is logged in, checked in, or on an active Pickup.';
