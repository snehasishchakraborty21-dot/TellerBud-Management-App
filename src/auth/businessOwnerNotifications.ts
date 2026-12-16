import type {
  BusinessOwnerNotificationListItem,
  BusinessOwnerNotificationsError,
  BusinessOwnerNotificationsErrorKind,
  GetBusinessOwnerNotificationCountsResponse,
  GetBusinessOwnerUnreadNotificationCountResponse,
  ListBusinessOwnerNotificationsResponse,
  MarkAllBusinessOwnerNotificationsReadResponse,
  SetBusinessOwnerNotificationReadResponse,
} from '../types/businessOwnerNotifications';
import { BUSINESS_OWNER_DEVICE_DECOMMISSION_TYPES } from '../types/businessOwnerNotifications';
import type {
  BONotification,
  NotificationActionType,
  NotificationCategory,
  NotificationPriority,
} from '../types/notifications';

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

function readBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return fallback;
}

export function businessOwnerNotificationsErrorMessage(
  kind: BusinessOwnerNotificationsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Owner to view notifications.';
    case 'permission':
      return 'This account is not authorised to view Business Owner notifications.';
    case 'not_found':
      return 'Notifications were not found for this Business.';
    case 'failed_precondition':
      return 'Notifications cannot be loaded in the current Business state.';
    case 'invalid_argument':
      return 'Invalid notifications request.';
    case 'aborted':
      return 'Notifications changed while loading. Please try again.';
    case 'service_unavailable':
      return 'Notifications are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load notifications right now.';
  }
}

export function isDeviceDecommissionNotification(item: {
  notificationType?: string | null;
  title?: string | null;
  category?: string | null;
  relatedReference?: string | null;
  deviceId?: string | null;
}): boolean {
  const type = (item.notificationType || '').trim().toUpperCase();
  if (
    (BUSINESS_OWNER_DEVICE_DECOMMISSION_TYPES as readonly string[]).includes(
      type
    ) ||
    type.includes('DECOMMISSION')
  ) {
    return true;
  }
  const title = (item.title || '').toLowerCase();
  if (title.includes('decommission')) return true;
  const category = (item.category || '').toLowerCase();
  const hasDeviceRef =
    Boolean(item.deviceId) ||
    /^TB-DEV-\d{6}$/i.test((item.relatedReference || '').trim());
  return category === 'system' && hasDeviceRef && title.includes('device');
}

export function formatNotificationCreatedAt(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatNotificationTimeAgo(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatNotificationCreatedAt(iso);
}

function mapCategory(value: string | null): NotificationCategory {
  const raw = (value || '').trim();
  const allowed: NotificationCategory[] = [
    'Cash / Float Requests',
    'Live Operations',
    'Agents',
    'Agent-to-Agent Liquidity',
    'Walk-In Transactions',
    'Attendance',
    'End-of-Day',
    'Global Wallet',
    'Charges & Commissions',
    'Charges & Revenue',
    'System',
  ];
  if ((allowed as string[]).includes(raw)) {
    return raw as NotificationCategory;
  }
  return 'System';
}

function mapPriority(value: string | null): NotificationPriority {
  const raw = (value || '').trim();
  if (raw === 'Urgent' || raw === 'Important' || raw === 'Normal') {
    return raw;
  }
  return 'Normal';
}

function mapActionType(value: string | null): NotificationActionType {
  const raw = (value || '').trim();
  const allowed: NotificationActionType[] = [
    'View Request',
    'View Agent',
    'View Transaction',
    'View Attendance',
    'Review End-of-Day',
    'View Wallet Entry',
    'View Charge',
    'View Commission',
    'View System',
  ];
  if ((allowed as string[]).includes(raw)) {
    return raw as NotificationActionType;
  }
  return 'View System';
}

/** Map a live list item onto the existing BONotification UI shape. */
export function mapBusinessOwnerNotificationToUi(
  item: BusinessOwnerNotificationListItem
): BONotification {
  const isDecommission = isDeviceDecommissionNotification(item);
  const createdAtIso = item.createdAt;
  const createdAtDisplay =
    formatNotificationCreatedAt(createdAtIso) ||
    (createdAtIso || '');
  const rawDate =
    createdAtIso && !Number.isNaN(new Date(createdAtIso).getTime())
      ? createdAtIso.slice(0, 10)
      : '';

  return {
    id: item.notificationId,
    title: item.title,
    message: item.message,
    category: isDecommission ? 'System' : mapCategory(item.category),
    priority: isDecommission
      ? item.priority
        ? mapPriority(item.priority)
        : 'Important'
      : mapPriority(item.priority),
    read: item.read,
    actionRequired: item.actionRequired,
    relatedReference:
      item.relatedReference || item.deviceId || undefined,
    agent:
      item.agentName
        ? {
            id: item.agentId || undefined,
            name: item.agentName,
          }
        : null,
    businessName: item.businessName || '',
    businessId: item.businessId || '',
    rawDate,
    createdAt: createdAtDisplay,
    timeAgo: formatNotificationTimeAgo(createdAtIso),
    actionType: isDecommission
      ? 'View System'
      : mapActionType(item.actionType),
    actionUrl: isDecommission
      ? '/business-owner/organization/devices'
      : item.actionUrl ||
        '/business-owner/communication/notifications',
  };
}

const OWNER_NOTIFICATION_DESTINATION_BASE = 'https://owner-destination.invalid';

/**
 * Header navigation target for a live Owner notification.
 * Allows only an internal `/business-owner` path. External, protocol-relative,
 * and other portals are rejected.
 */
export function ownerNotificationDestination(
  actionUrl: string | null | undefined
): string | null {
  if (typeof actionUrl !== 'string') return null;
  const raw = actionUrl.trim();
  if (raw === '' || !raw.startsWith('/') || raw.startsWith('//')) return null;
  if (/[\s\\]/.test(raw) || raw.toLowerCase().includes('javascript:')) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw, OWNER_NOTIFICATION_DESTINATION_BASE);
  } catch {
    return null;
  }
  if (parsed.origin !== OWNER_NOTIFICATION_DESTINATION_BASE) return null;
  const pathname = parsed.pathname;
  if (
    pathname !== '/business-owner' &&
    !pathname.startsWith('/business-owner/')
  ) {
    return null;
  }
  const segments = pathname.split('/');
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    return null;
  }
  if (/%2e|%5c|%2f/i.test(pathname)) return null;
  return `${pathname}${parsed.search}${parsed.hash}`;
}

export function parseBusinessOwnerNotificationListItem(
  value: unknown
): BusinessOwnerNotificationListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Notification payload was malformed.',
    } satisfies BusinessOwnerNotificationsError;
  }

  const notificationId =
    asTrimmedString(root.notificationId) ||
    asTrimmedString(root.id) ||
    asTrimmedString(root.notification_id);
  const title = asTrimmedString(root.title);
  const message = asTrimmedString(root.message);
  if (!notificationId || !title) {
    throw {
      kind: 'service_unavailable',
      message: 'Notification response was missing id or title.',
    } satisfies BusinessOwnerNotificationsError;
  }

  const agentRec = asRecord(root.agent);
  const deviceId =
    readNullableString(root.deviceId) ||
    readNullableString(root.relatedEntityId) ||
    (asTrimmedString(root.relatedReference).match(/^TB-DEV-\d{6}$/i)
      ? asTrimmedString(root.relatedReference)
      : null);

  return {
    notificationId,
    title,
    message,
    createdAt:
      readNullableString(root.createdAt) ||
      readNullableString(root.created_at) ||
      readNullableString(root.sentAt),
    read: readBoolean(root.read, false),
    actionRequired: readBoolean(
      root.actionRequired ?? root.action_required,
      false
    ),
    category: readNullableString(root.category),
    priority: readNullableString(root.priority),
    relatedReference:
      readNullableString(root.relatedReference) ||
      readNullableString(root.related_reference) ||
      deviceId,
    businessId:
      readNullableString(root.businessId) ||
      readNullableString(root.business_id),
    businessName:
      readNullableString(root.businessName) ||
      readNullableString(root.business_name),
    agentId:
      readNullableString(root.agentId) ||
      (agentRec ? readNullableString(agentRec.id) : null),
    agentName:
      readNullableString(root.agentName) ||
      (agentRec ? readNullableString(agentRec.name) : null),
    notificationType:
      readNullableString(root.notificationType) ||
      readNullableString(root.type) ||
      readNullableString(root.eventType) ||
      readNullableString(root.event_type),
    deviceId,
    actionType:
      readNullableString(root.actionType) ||
      readNullableString(root.action_type),
    actionUrl:
      readNullableString(root.actionUrl) ||
      readNullableString(root.action_url),
  };
}

export function parseListBusinessOwnerNotificationsResponse(
  data: unknown
): ListBusinessOwnerNotificationsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.notifications)) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty or invalid Business Owner notifications list response.',
    } satisfies BusinessOwnerNotificationsError;
  }
  const nextPageToken =
    root.nextPageToken === null || root.nextPageToken === undefined
      ? null
      : asTrimmedString(root.nextPageToken) || null;

  return {
    notifications: root.notifications.map((item) =>
      parseBusinessOwnerNotificationListItem(item)
    ),
    nextPageToken,
  };
}

export function parseSetBusinessOwnerNotificationReadResponse(
  data: unknown
): SetBusinessOwnerNotificationReadResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty set-notification-read response.',
    } satisfies BusinessOwnerNotificationsError;
  }
  const id =
    asTrimmedString(root.id) ||
    asTrimmedString(root.notificationId) ||
    asTrimmedString(root.notification_id);
  if (!id) {
    throw {
      kind: 'service_unavailable',
      message: 'Set-read response was missing notification id.',
    } satisfies BusinessOwnerNotificationsError;
  }
  if (typeof root.read !== 'boolean') {
    throw {
      kind: 'service_unavailable',
      message: 'Set-read response was missing a boolean read flag.',
    } satisfies BusinessOwnerNotificationsError;
  }
  return { id, read: root.read };
}

export function parseMarkAllBusinessOwnerNotificationsReadResponse(
  data: unknown
): MarkAllBusinessOwnerNotificationsReadResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty mark-all-notifications-read response.',
    } satisfies BusinessOwnerNotificationsError;
  }
  const complete =
    root.complete === true ||
    root.done === true ||
    root.isComplete === true;
  const continuationToken =
    root.continuationToken === null ||
    root.continuationToken === undefined
      ? null
      : asTrimmedString(root.continuationToken) ||
        asTrimmedString(root.nextContinuationToken) ||
        null;
  return {
    complete,
    continuationToken: complete ? null : continuationToken,
  };
}

/** Apply a confirmed { id, read } onto a loaded list (immutable). */
export function applyBusinessOwnerNotificationReadState(
  list: BONotification[],
  id: string,
  read: boolean
): BONotification[] {
  return list.map((item) => (item.id === id ? { ...item, read } : item));
}

function parseNonNegativeIntCount(
  value: unknown,
  label: string
): number {
  let parsed: number | null = null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    parsed = Math.trunc(value);
  } else if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value.trim());
    if (Number.isFinite(n)) parsed = Math.trunc(n);
  }
  if (parsed === null || parsed < 0) {
    throw {
      kind: 'service_unavailable',
      message: `${label} was not a non-negative integer.`,
    } satisfies BusinessOwnerNotificationsError;
  }
  return parsed;
}

/** Parse `{ unreadCount, actionRequiredCount }` as non-negative integers (including 0). */
export function parseGetBusinessOwnerNotificationCountsResponse(
  data: unknown
): GetBusinessOwnerNotificationCountsResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty notification counts response.',
    } satisfies BusinessOwnerNotificationsError;
  }
  return {
    unreadCount: parseNonNegativeIntCount(
      root.unreadCount ?? root.unread_count ?? root.unread,
      'unreadCount'
    ),
    actionRequiredCount: parseNonNegativeIntCount(
      root.actionRequiredCount ??
        root.action_required_count ??
        root.actionRequired,
      'actionRequiredCount'
    ),
  };
}

/**
 * Parse `{ unreadCount }` from getBusinessOwnerUnreadNotificationCount.
 * Does not accept a missing count as zero and does not require action-required.
 */
export function parseGetBusinessOwnerUnreadNotificationCountResponse(
  data: unknown
): GetBusinessOwnerUnreadNotificationCountResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty unread notification count response.',
    } satisfies BusinessOwnerNotificationsError;
  }
  if (!('unreadCount' in root) && !('unread_count' in root) && !('unread' in root)) {
    throw {
      kind: 'service_unavailable',
      message: 'Unread notification count response was missing unreadCount.',
    } satisfies BusinessOwnerNotificationsError;
  }
  return {
    unreadCount: parseNonNegativeIntCount(
      root.unreadCount ?? root.unread_count ?? root.unread,
      'unreadCount'
    ),
  };
}

export function mapBusinessOwnerNotificationsError(
  err: unknown
): BusinessOwnerNotificationsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessOwnerNotificationsError).message === 'string'
  ) {
    return err as BusinessOwnerNotificationsError;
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

  const kindMap: Record<string, BusinessOwnerNotificationsErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    aborted: 'aborted',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessOwnerNotificationsErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
  };
}

/** Append page rows without duplicate notification IDs; preserve order. */
export function mergeBusinessOwnerNotificationsById(
  existing: BONotification[],
  incoming: BONotification[]
): BONotification[] {
  const seen = new Set(existing.map((n) => n.id));
  const appended: BONotification[] = [];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    appended.push(item);
  }
  return [...existing, ...appended];
}
