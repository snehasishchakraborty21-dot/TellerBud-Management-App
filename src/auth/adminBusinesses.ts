import type {
  AdminBusinessAgentDetails,
  AdminBusinessAgentListItem,
  AdminBusinessDetails,
  AdminBusinessListItem,
  AdminBusinessOwnerAccount,
  AdminBusinessOwnerAccountLoadState,
  AdminBusinessStatusHistoryEntry,
  AdminBusinessWalletProvisioningState,
  AdminBusinessWalletSummary,
  AdminBusinessesError,
  AdminBusinessesErrorKind,
  AdminMutableBusinessStatus,
  GetAdminBusinessAgentResponse,
  GetAdminBusinessOwnerAccountResponse,
  GetAdminBusinessResponse,
  GetAdminBusinessWalletSummaryResponse,
  ListAdminBusinessAgentsResponse,
  ListAdminBusinessesResponse,
  ListAdminBusinessStatusHistoryResponse,
  UpdateAdminBusinessStatusResponse,
} from '../types/adminBusinesses';
import {
  ADMIN_AGENT_ID_PATTERN,
  ADMIN_BUSINESS_ID_PATTERN,
  ADMIN_BUSINESS_LIST_STATUSES,
  ADMIN_OWNER_SIGN_IN_ID_PATTERN,
  MAX_ADMIN_BUSINESS_STATUS_REASON_LENGTH,
} from '../types/adminBusinesses';
import { maskZambianPhoneNumber } from '../data/mockBusinessData';
import type { BusinessAccountStatus, BusinessRecord } from '../types/business';

export const ADMIN_BUSINESS_SUSPEND_CONFIRMATION =
  'Suspension blocks new Cash Pickup assignments and pauses Agent confirmation on existing requests. Assigned requests stay assigned and existing Reservation Charge holds remain in place. Customers can still complete a request if provider confirmation was already recorded. Wallet balances are not frozen.';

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

export function adminBusinessesErrorMessage(
  kind: AdminBusinessesErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view businesses.';
    case 'permission':
      return 'This account is not authorised to view the Business Directory.';
    case 'not_found':
      return 'Business not found.';
    case 'failed_precondition':
      return 'Business Directory cannot be loaded in the current state.';
    case 'invalid_argument':
      return 'Invalid Business request.';
    case 'aborted':
      return 'Business Directory changed while loading. Please try again.';
    case 'ambiguous':
      return 'Status change result could not be confirmed. Refresh and verify before retrying.';
    case 'service_unavailable':
      return 'Business Directory is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load businesses right now.';
  }
}

export function isAdminBusinessListStatus(value: string): boolean {
  return (ADMIN_BUSINESS_LIST_STATUSES as readonly string[]).includes(value);
}

function formatRegisteredDate(iso: string | null): string {
  if (!iso) return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function mapStatus(value: string): BusinessAccountStatus {
  if (value === 'Active' || value === 'Pending' || value === 'Suspended') {
    return value;
  }
  return 'Active';
}

/** Map a live directory row onto the existing BusinessRecord UI shape. */
export function mapAdminBusinessListItemToUi(
  item: AdminBusinessListItem
): BusinessRecord {
  const registeredIso = item.activatedAt || item.createdAt || '';
  return {
    id: item.businessId,
    name: item.name,
    registrationNumber: '',
    businessType: '',
    logoInitials: item.logoInitials || '?',
    ownerName: item.ownerName || 'Unavailable',
    ownerId: item.ownerPublicId || '',
    ownerPhone: '',
    ownerPhoneMasked: '',
    ownerEmail: item.ownerEmail || '',
    ownerAccountStatus: 'Active',
    city: '',
    province: '',
    country: 'Zambia',
    streetAddress: '',
    associatedAgents: 0,
    agentsOnline: 0,
    agentsOffline: 0,
    agentsAssigned: 0,
    agentsAvailable: 0,
    contextualAgents: [],
    sharedWalletBalance: 0,
    availableBalance: 0,
    reservedFunds: 0,
    walletState: 'Active',
    lastWalletActivity: '',
    pendingTopUps: 0,
    pendingTopUpRequests: [],
    recentLedgerEntries: [],
    walletTopUpsList: [],
    activityLogs: [],
    lastActivity: '',
    lastActivityIso: registeredIso,
    recentActivity: {
      lastActivity: '',
      reference: '',
      activityType: '',
      actor: '',
      timestamp: '',
    },
    registeredDate: formatRegisteredDate(registeredIso || null),
    registeredDateIso: registeredIso ? registeredIso.slice(0, 10) : '',
    createdAt: item.createdAt || registeredIso || undefined,
    operatingCurrency: 'ZMW',
    timeZone: 'Africa/Lusaka (CAT)',
    status: mapStatus(item.status),
    onboardingApplicationId: item.onboardingApplicationId,
    isLiveDirectoryRow: true,
  };
}

export function parseAdminBusinessListItem(
  value: unknown
): AdminBusinessListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Business payload was malformed.',
    } satisfies AdminBusinessesError;
  }
  const businessId = asTrimmedString(root.businessId);
  const name = asTrimmedString(root.name);
  const status = asTrimmedString(root.status);
  if (!businessId || !ADMIN_BUSINESS_ID_PATTERN.test(businessId) || !name) {
    throw {
      kind: 'service_unavailable',
      message: 'Business response was missing required identity fields.',
    } satisfies AdminBusinessesError;
  }
  if (!status) {
    throw {
      kind: 'service_unavailable',
      message: 'Business response was missing status.',
    } satisfies AdminBusinessesError;
  }
  return {
    businessId,
    name,
    status,
    ownerPublicId: readNullableString(root.ownerPublicId),
    ownerName: readNullableString(root.ownerName),
    ownerEmail: readNullableString(root.ownerEmail),
    onboardingApplicationId: readNullableString(root.onboardingApplicationId),
    logoInitials: asTrimmedString(root.logoInitials) || '?',
    activatedAt: readNullableString(root.activatedAt),
    createdAt: readNullableString(root.createdAt),
    updatedAt: readNullableString(root.updatedAt),
  };
}

export function parseListAdminBusinessesResponse(
  data: unknown
): ListAdminBusinessesResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.businesses)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid Admin businesses list response.',
    } satisfies AdminBusinessesError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    businesses: root.businesses.map((item) =>
      parseAdminBusinessListItem(item)
    ),
    nextPageToken,
  };
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const trimmed = asTrimmedString(entry);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function readStringRecord(value: unknown): Record<string, string> {
  const root = asRecord(value);
  if (!root) return {};
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(root)) {
    const city = key.trim();
    const address = asTrimmedString(entry);
    if (!city || !address) continue;
    out[city] = address;
  }
  return out;
}

function readNullableNonNegativeInt(value: unknown): number | null {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    return null;
  }
  return value;
}

/** Parse getAdminBusiness allowlisted details payload. */
export function parseAdminBusinessDetails(
  value: unknown
): AdminBusinessDetails {
  const base = parseAdminBusinessListItem(value);
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Business details payload was malformed.',
    } satisfies AdminBusinessesError;
  }
  return {
    ...base,
    registrationNumber: readNullableString(root.registrationNumber),
    businessType: readNullableString(root.businessType),
    tradingName: readNullableString(root.tradingName),
    legalBusinessName: readNullableString(root.legalBusinessName),
    ownerPhone: readNullableString(root.ownerPhone),
    streetAddress: readNullableString(root.streetAddress),
    city: readNullableString(root.city),
    operatingCities: readStringArray(root.operatingCities),
    cityLocations: readStringRecord(root.cityLocations),
    proposedAgentsCount: readNullableNonNegativeInt(root.proposedAgentsCount),
    selectedProviders: readStringArray(root.selectedProviders),
    onboardingStatus: readNullableString(root.onboardingStatus),
  };
}

export function parseGetAdminBusinessResponse(
  data: unknown
): GetAdminBusinessResponse {
  const root = asRecord(data);
  if (!root || root.business === undefined) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid getAdminBusiness response.',
    } satisfies AdminBusinessesError;
  }
  return { business: parseAdminBusinessDetails(root.business) };
}

/** Map getAdminBusiness details onto the existing BusinessRecord UI shape. */
export function mapAdminBusinessDetailsToUi(
  item: AdminBusinessDetails
): BusinessRecord {
  const base = mapAdminBusinessListItemToUi(item);
  const phone = item.ownerPhone || '';
  return {
    ...base,
    registrationNumber: item.registrationNumber || '',
    businessType: item.businessType || '',
    ownerPhone: phone,
    ownerPhoneMasked: phone ? maskZambianPhoneNumber(phone) : '',
    city: item.city || '',
    streetAddress: item.streetAddress || '',
    tradingName: item.tradingName,
    legalBusinessName: item.legalBusinessName,
    operatingCities: item.operatingCities,
    cityLocations: item.cityLocations,
    proposedAgentsCount: item.proposedAgentsCount,
    selectedProviders: item.selectedProviders,
    onboardingStatus: item.onboardingStatus,
    isLiveDirectoryRow: true,
  };
}

export function mapAdminBusinessesError(err: unknown): AdminBusinessesError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminBusinessesError).message === 'string'
  ) {
    return err as AdminBusinessesError;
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

  const kindMap: Record<string, AdminBusinessesErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    aborted: 'aborted',
  };

  const detailsRaw =
    err && typeof err === 'object' && 'details' in err
      ? (err as { details?: unknown }).details
      : undefined;
  const detailsRec = asRecord(detailsRaw);
  const details = detailsRec
    ? {
        reason: asTrimmedString(detailsRec.reason) || undefined,
        businessId: asTrimmedString(detailsRec.businessId) || undefined,
        expectedStatus:
          asTrimmedString(detailsRec.expectedStatus) || undefined,
        currentStatus: asTrimmedString(detailsRec.currentStatus) || undefined,
        status: asTrimmedString(detailsRec.status) || undefined,
      }
    : undefined;

  // Network / timeout / internal — write may have applied; reread before retry.
  if (
    normalized === 'unavailable' ||
    normalized === 'internal' ||
    normalized === 'deadline-exceeded' ||
    normalized === 'resource-exhausted' ||
    !normalized
  ) {
    return {
      kind: 'ambiguous',
      code: normalized || code || undefined,
      message: adminBusinessesErrorMessage('ambiguous'),
      details,
    };
  }

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      adminBusinessesErrorMessage(kind === 'unknown' ? 'unknown' : kind),
    details,
  };
}

export function isStaleBusinessStatusError(err: AdminBusinessesError): boolean {
  return (
    err.kind === 'aborted' && err.details?.reason === 'stale_business_status'
  );
}

/** failed-precondition when Business is already at target with a different reason. */
export function isAlreadyAtTargetStatusError(
  err: AdminBusinessesError
): boolean {
  return (
    err.kind === 'failed_precondition' &&
    err.details?.reason === 'already_at_target_status'
  );
}

/**
 * After an ambiguous status-mutation network failure, confirm success only when
 * the reread row is already at the intended target status. Directory reads do
 * not expose the audit reason fingerprint, so matching status is the allowlist
 * signal (same as treating updated:false after a confirmed identical retry).
 */
export function reconcileAdminBusinessStatusUpdate(
  reloaded: Pick<AdminBusinessListItem, 'status'>,
  targetStatus: AdminMutableBusinessStatus
): 'applied' | 'unchanged' | 'conflict' {
  if (reloaded.status === targetStatus) return 'applied';
  if (
    reloaded.status === 'Active' ||
    reloaded.status === 'Suspended' ||
    reloaded.status === 'Pending'
  ) {
    return 'unchanged';
  }
  return 'conflict';
}

export function parseUpdateAdminBusinessStatusResponse(
  data: unknown
): UpdateAdminBusinessStatusResponse {
  const root = asRecord(data);
  if (!root || root.business === undefined) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid updateAdminBusinessStatus response.',
    } satisfies AdminBusinessesError;
  }
  return {
    business: parseAdminBusinessListItem(root.business),
    previousStatus: asTrimmedString(root.previousStatus),
    updated: root.updated === true,
  };
}

/**
 * Apply a returned directory list item onto an existing UI row, preserving
 * detail-only fields loaded from getAdminBusiness.
 */
export function applyAdminBusinessListItemToUi(
  existing: BusinessRecord | undefined,
  item: AdminBusinessListItem
): BusinessRecord {
  const mapped = mapAdminBusinessListItemToUi(item);
  if (!existing?.isLiveDirectoryRow) return mapped;
  return {
    ...existing,
    id: mapped.id,
    name: mapped.name,
    logoInitials: mapped.logoInitials,
    ownerName: mapped.ownerName,
    ownerId: mapped.ownerId,
    ownerEmail: mapped.ownerEmail,
    status: mapped.status,
    onboardingApplicationId: mapped.onboardingApplicationId,
    registeredDate: mapped.registeredDate,
    registeredDateIso: mapped.registeredDateIso,
    createdAt: mapped.createdAt,
    lastActivityIso: mapped.lastActivityIso,
    isLiveDirectoryRow: true,
  };
}

/** Append pages without duplicate business IDs; preserve server order. */
export function mergeAdminBusinessesById(
  existing: BusinessRecord[],
  incoming: BusinessRecord[]
): BusinessRecord[] {
  const seen = new Set(existing.map((b) => b.id));
  const appended: BusinessRecord[] = [];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    appended.push(item);
  }
  return [...existing, ...appended];
}

export function normalizeAdminBusinessStatusReason(reason: string): string {
  return reason.trim().replace(/\s+/g, ' ');
}

export function isValidAdminBusinessStatusReason(reason: string): boolean {
  const normalized = normalizeAdminBusinessStatusReason(reason);
  return (
    normalized.length >= 1 &&
    normalized.length <= MAX_ADMIN_BUSINESS_STATUS_REASON_LENGTH
  );
}

/** Label Active → Suspended as Suspended; Suspended → Active as Reactivated. */
export function labelAdminBusinessStatusChange(
  previousStatus: string,
  newStatus: string
): string {
  if (previousStatus === 'Active' && newStatus === 'Suspended') {
    return 'Suspended';
  }
  if (previousStatus === 'Suspended' && newStatus === 'Active') {
    return 'Reactivated';
  }
  return `${previousStatus} → ${newStatus}`;
}

export function formatAdminBusinessStatusHistoryTimestamp(
  iso: string
): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function parseAdminBusinessStatusHistoryEntry(
  value: unknown
): AdminBusinessStatusHistoryEntry {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Status history entry was malformed.',
    } satisfies AdminBusinessesError;
  }
  const entryId = asTrimmedString(root.entryId);
  const previousStatus = asTrimmedString(root.previousStatus);
  const newStatus = asTrimmedString(root.newStatus);
  const timestamp = asTrimmedString(root.timestamp);
  const reason = asTrimmedString(root.reason);
  const adminId = asTrimmedString(root.adminId);
  if (
    !entryId ||
    !previousStatus ||
    !newStatus ||
    !timestamp ||
    !reason ||
    !adminId
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Status history entry was missing required fields.',
    } satisfies AdminBusinessesError;
  }
  return {
    entryId,
    previousStatus,
    newStatus,
    timestamp,
    reason,
    adminId,
  };
}

export function parseListAdminBusinessStatusHistoryResponse(
  data: unknown
): ListAdminBusinessStatusHistoryResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.entries)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid status history response.',
    } satisfies AdminBusinessesError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    entries: root.entries.map((item) =>
      parseAdminBusinessStatusHistoryEntry(item)
    ),
    nextPageToken,
  };
}

/** Append history pages without duplicate entryIds; preserve server order. */
export function mergeAdminBusinessStatusHistoryById(
  existing: AdminBusinessStatusHistoryEntry[],
  incoming: AdminBusinessStatusHistoryEntry[]
): AdminBusinessStatusHistoryEntry[] {
  const seen = new Set(existing.map((e) => e.entryId));
  const appended: AdminBusinessStatusHistoryEntry[] = [];
  for (const item of incoming) {
    if (seen.has(item.entryId)) continue;
    seen.add(item.entryId);
    appended.push(item);
  }
  return [...existing, ...appended];
}

const OWNER_ACCOUNT_LOAD_STATES = new Set<AdminBusinessOwnerAccountLoadState>([
  'not_provisioned',
  'loaded',
  'unavailable',
]);

/** Readable Owner membership status for Account & Access. */
export function labelAdminOwnerAccountStatus(
  status: string | null | undefined
): string {
  if (!status) return 'Unavailable';
  switch (status) {
    case 'pending_passcode_setup':
      return 'Pending passcode setup';
    case 'active':
      return 'Active';
    case 'Active':
      return 'Active';
    case 'Suspended':
      return 'Suspended';
    default:
      return status.replace(/_/g, ' ');
  }
}

export function formatAdminOwnerLastSignInAt(
  iso: string | null | undefined
): string | null {
  if (!iso || !String(iso).trim()) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function parseAdminBusinessOwnerAccount(
  value: unknown
): AdminBusinessOwnerAccount {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Owner account payload was malformed.',
    } satisfies AdminBusinessesError;
  }
  const accountLoadStateRaw = asTrimmedString(root.accountLoadState);
  if (
    !OWNER_ACCOUNT_LOAD_STATES.has(
      accountLoadStateRaw as AdminBusinessOwnerAccountLoadState
    )
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Owner account response was missing accountLoadState.',
    } satisfies AdminBusinessesError;
  }
  const signInIdentifier = readNullableString(root.signInIdentifier);
  if (
    signInIdentifier !== null &&
    !ADMIN_OWNER_SIGN_IN_ID_PATTERN.test(signInIdentifier)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Owner sign-in identifier was invalid.',
    } satisfies AdminBusinessesError;
  }
  const ownerPublicId = readNullableString(root.ownerPublicId);
  if (
    ownerPublicId !== null &&
    !ADMIN_OWNER_SIGN_IN_ID_PATTERN.test(ownerPublicId)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Owner public ID was invalid.',
    } satisfies AdminBusinessesError;
  }
  return {
    ownerPublicId,
    signInIdentifier,
    ownerAccountStatus: readNullableString(root.ownerAccountStatus),
    lastSignInAt: readNullableString(root.lastSignInAt),
    accountLoadState:
      accountLoadStateRaw as AdminBusinessOwnerAccountLoadState,
  };
}

export function parseGetAdminBusinessOwnerAccountResponse(
  data: unknown
): GetAdminBusinessOwnerAccountResponse {
  const root = asRecord(data);
  if (!root || root.ownerAccount === undefined) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid getAdminBusinessOwnerAccount response.',
    } satisfies AdminBusinessesError;
  }
  const businessId = asTrimmedString(root.businessId);
  if (!businessId || !ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Owner account response was missing businessId.',
    } satisfies AdminBusinessesError;
  }
  return {
    businessId,
    ownerAccount: parseAdminBusinessOwnerAccount(root.ownerAccount),
  };
}

/** Store/Booth assignment IDs for the live agent roster; Unassigned if both null. */
export function formatAdminBusinessAgentAssignment(
  storeId: string | null | undefined,
  boothId: string | null | undefined
): string {
  const store = storeId && String(storeId).trim() ? String(storeId).trim() : null;
  const booth = boothId && String(boothId).trim() ? String(boothId).trim() : null;
  if (!store && !booth) return 'Unassigned';
  if (store && booth) return `${store} · ${booth}`;
  return store || booth || 'Unassigned';
}

/**
 * View Agent Info assignment label: prefer verified names, else IDs.
 * Unassigned when both Store and Booth IDs are null.
 */
export function formatAdminBusinessAgentAssignmentDetails(agent: {
  storeId: string | null;
  boothId: string | null;
  storeName?: string | null;
  boothName?: string | null;
}): string {
  if (!agent.storeId && !agent.boothId) return 'Unassigned';
  const store =
    (agent.storeName && agent.storeName.trim()) ||
    (agent.storeId && agent.storeId.trim()) ||
    null;
  const booth =
    (agent.boothName && agent.boothName.trim()) ||
    (agent.boothId && agent.boothId.trim()) ||
    null;
  if (store && booth) return `${store} · ${booth}`;
  return store || booth || 'Unassigned';
}

export function parseAdminBusinessAgentListItem(
  value: unknown
): AdminBusinessAgentListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Agent roster row was malformed.',
    } satisfies AdminBusinessesError;
  }
  const agentId = asTrimmedString(root.agentId);
  const displayName = asTrimmedString(root.displayName);
  const status = asTrimmedString(root.status);
  if (!agentId || !ADMIN_AGENT_ID_PATTERN.test(agentId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Agent roster row had an invalid agentId.',
    } satisfies AdminBusinessesError;
  }
  if (!displayName || !status) {
    throw {
      kind: 'service_unavailable',
      message: 'Agent roster row was missing required fields.',
    } satisfies AdminBusinessesError;
  }
  return {
    agentId,
    displayName,
    status,
    storeId: readNullableString(root.storeId),
    boothId: readNullableString(root.boothId),
  };
}

export function parseListAdminBusinessAgentsResponse(
  data: unknown
): ListAdminBusinessAgentsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.agents)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid listAdminBusinessAgents response.',
    } satisfies AdminBusinessesError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;
  return {
    agents: root.agents.map((item) => parseAdminBusinessAgentListItem(item)),
    nextPageToken,
  };
}

/** Append agent pages without duplicate agentIds; preserve server order. */
export function mergeAdminBusinessAgentsById(
  existing: AdminBusinessAgentListItem[],
  incoming: AdminBusinessAgentListItem[]
): AdminBusinessAgentListItem[] {
  const seen = new Set(existing.map((a) => a.agentId));
  const appended: AdminBusinessAgentListItem[] = [];
  for (const item of incoming) {
    if (seen.has(item.agentId)) continue;
    seen.add(item.agentId);
    appended.push(item);
  }
  return [...existing, ...appended];
}

export function parseAdminBusinessAgentDetails(
  value: unknown
): AdminBusinessAgentDetails {
  const roster = parseAdminBusinessAgentListItem(value);
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Agent details payload was malformed.',
    } satisfies AdminBusinessesError;
  }
  return {
    ...roster,
    storeName: readNullableString(root.storeName),
    boothName: readNullableString(root.boothName),
    phoneMasked: readNullableString(root.phoneMasked),
  };
}

export function parseGetAdminBusinessAgentResponse(
  data: unknown
): GetAdminBusinessAgentResponse {
  const root = asRecord(data);
  if (!root || root.agent === undefined) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid getAdminBusinessAgent response.',
    } satisfies AdminBusinessesError;
  }
  return {
    agent: parseAdminBusinessAgentDetails(root.agent),
  };
}

const WALLET_PROVISIONING_STATES =
  new Set<AdminBusinessWalletProvisioningState>([
    'not_provisioned',
    'provisioned',
    'unavailable',
  ]);

/** Format integer ngwee as ZMW with two decimal places (including zero). */
export function formatAdminBusinessWalletNgweeAsZmw(ngwee: number): string {
  const kwacha = ngwee / 100;
  return `ZMW ${kwacha.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatAdminBusinessWalletLastActivityAt(
  iso: string | null | undefined
): string | null {
  if (!iso || !String(iso).trim()) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isNonNegativeNgwee(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
  );
}

export function parseAdminBusinessWalletSummary(
  value: unknown
): AdminBusinessWalletSummary {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Wallet summary payload was malformed.',
    } satisfies AdminBusinessesError;
  }
  if (root.currency !== 'ZMW') {
    throw {
      kind: 'service_unavailable',
      message: 'Wallet summary currency was invalid.',
    } satisfies AdminBusinessesError;
  }
  if (
    !isNonNegativeNgwee(root.settledBalanceNgwee) ||
    !isNonNegativeNgwee(root.heldBalanceNgwee) ||
    !isNonNegativeNgwee(root.availableBalanceNgwee)
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Wallet summary balances were invalid.',
    } satisfies AdminBusinessesError;
  }
  return {
    currency: 'ZMW',
    settledBalanceNgwee: root.settledBalanceNgwee,
    heldBalanceNgwee: root.heldBalanceNgwee,
    availableBalanceNgwee: root.availableBalanceNgwee,
    createdAt: readNullableString(root.createdAt),
    updatedAt: readNullableString(root.updatedAt),
    lastWalletActivityAt: readNullableString(root.lastWalletActivityAt),
  };
}

export function parseGetAdminBusinessWalletSummaryResponse(
  data: unknown
): GetAdminBusinessWalletSummaryResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid getAdminBusinessWalletSummary response.',
    } satisfies AdminBusinessesError;
  }
  const businessId = asTrimmedString(root.businessId);
  if (!businessId || !ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Wallet summary response was missing businessId.',
    } satisfies AdminBusinessesError;
  }
  const stateRaw = asTrimmedString(root.walletProvisioningState);
  if (
    !WALLET_PROVISIONING_STATES.has(
      stateRaw as AdminBusinessWalletProvisioningState
    )
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Wallet summary response was missing walletProvisioningState.',
    } satisfies AdminBusinessesError;
  }
  const walletProvisioningState =
    stateRaw as AdminBusinessWalletProvisioningState;
  let wallet: AdminBusinessWalletSummary | null = null;
  if (root.wallet !== null && root.wallet !== undefined) {
    wallet = parseAdminBusinessWalletSummary(root.wallet);
  }
  if (walletProvisioningState === 'provisioned' && wallet === null) {
    throw {
      kind: 'service_unavailable',
      message: 'Provisioned wallet summary was missing wallet balances.',
    } satisfies AdminBusinessesError;
  }
  if (
    (walletProvisioningState === 'not_provisioned' ||
      walletProvisioningState === 'unavailable') &&
    wallet !== null
  ) {
    throw {
      kind: 'service_unavailable',
      message: 'Wallet summary payload mismatched provisioning state.',
    } satisfies AdminBusinessesError;
  }
  return {
    businessId,
    businessStatus: readNullableString(root.businessStatus),
    walletProvisioningState,
    wallet,
  };
}
