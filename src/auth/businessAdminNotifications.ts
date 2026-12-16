/**
 * Strict parsers for Business Admin notification callables.
 * Drop unknown fields. Never invent unread totals or destination rows.
 */

import { BA_CASH_FLOAT_REQUEST_ID_PATTERN } from '../types/businessAdminCashFloat';
import { BA_PEER_CF_REQ_ID_PATTERN } from '../types/businessAdminPeerCashFloat';
import {
  BA_NOTIFICATION_ID_PATTERN,
  BA_NOTIFICATION_RECORD_CASH_PICKUP,
  BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_TYPES,
  type BusinessAdminNotificationDestination,
  type BusinessAdminNotificationListItem,
  type BusinessAdminNotificationRecordType,
  type BusinessAdminNotificationsError,
  type BusinessAdminNotificationsErrorKind,
  type ListBusinessAdminNotificationsResponse,
  type MarkBusinessAdminNotificationReadResponse,
} from '../types/businessAdminNotifications';

/** Cash pickup requestId: backend uses /^[A-Za-z0-9_-]{6,128}$/. */
export const BA_CASH_PICKUP_REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptionalIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  return trimmed;
}

function parseRequiredIso(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  return trimmed;
}

function parseNonEmptyString(value: unknown, maxLen = 2000): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function parseNotificationId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!BA_NOTIFICATION_ID_PATTERN.test(trimmed)) return null;
  return trimmed;
}

export function isBusinessAdminNotificationRecordType(
  value: unknown
): value is BusinessAdminNotificationRecordType {
  return (
    typeof value === 'string' &&
    (BA_NOTIFICATION_RECORD_TYPES as readonly string[]).includes(value)
  );
}

/**
 * Validate requestId shape for an allowlisted recordType.
 * Returns null when the id is empty, wrong shape, or type is unknown.
 */
export function parseBusinessAdminDestinationRequestId(
  recordType: BusinessAdminNotificationRecordType,
  requestId: unknown
): string | null {
  if (typeof requestId !== 'string') return null;
  const trimmed = requestId.trim();
  if (!trimmed) return null;

  if (recordType === BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT) {
    return BA_CASH_FLOAT_REQUEST_ID_PATTERN.test(trimmed) ? trimmed : null;
  }
  if (recordType === BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT) {
    return BA_PEER_CF_REQ_ID_PATTERN.test(trimmed) ? trimmed : null;
  }
  if (recordType === BA_NOTIFICATION_RECORD_CASH_PICKUP) {
    return BA_CASH_PICKUP_REQUEST_ID_PATTERN.test(trimmed) ? trimmed : null;
  }
  return null;
}

export function parseBusinessAdminNotificationDestination(
  raw: unknown
): BusinessAdminNotificationDestination | null {
  if (!isPlainObject(raw)) return null;
  if (!isBusinessAdminNotificationRecordType(raw.recordType)) return null;
  const requestId = parseBusinessAdminDestinationRequestId(
    raw.recordType,
    raw.requestId
  );
  if (!requestId) return null;
  return { recordType: raw.recordType, requestId };
}

/**
 * Privacy: only allowlisted destination fields. Drop any customer PII
 * or extra keys the backend may attach to destination.
 */
export function parseBusinessAdminNotificationListItem(
  raw: unknown
): BusinessAdminNotificationListItem | null {
  if (!isPlainObject(raw)) return null;

  const id = parseNotificationId(raw.id);
  if (!id) return null;

  const eventType = parseNonEmptyString(raw.eventType, 200);
  if (!eventType) return null;

  const title = parseNonEmptyString(raw.title, 500);
  if (!title) return null;

  const message = parseNonEmptyString(raw.message, 4000);
  if (!message) return null;

  if (typeof raw.read !== 'boolean') return null;
  const readAt = parseOptionalIso(raw.readAt);
  if (raw.read === true && !readAt) return null;
  if (raw.read === false && readAt !== null) {
    // Tolerate backend returning null-only when unread; reject truthy readAt when unread.
    return null;
  }

  const createdAt = parseRequiredIso(raw.createdAt);
  if (!createdAt) return null;

  const destination = parseBusinessAdminNotificationDestination(raw.destination);
  if (!destination) return null;

  return {
    id,
    eventType,
    title,
    message,
    read: raw.read,
    readAt: raw.read ? readAt : null,
    createdAt,
    destination,
  };
}

export function parseListBusinessAdminNotificationsResponse(
  raw: unknown
): ListBusinessAdminNotificationsResponse | null {
  if (!isPlainObject(raw)) return null;
  if (!Array.isArray(raw.notifications)) return null;

  const notifications: BusinessAdminNotificationListItem[] = [];
  for (const row of raw.notifications) {
    const parsed = parseBusinessAdminNotificationListItem(row);
    if (!parsed) return null;
    notifications.push(parsed);
  }

  let nextPageToken: string | null = null;
  if (raw.nextPageToken !== null && raw.nextPageToken !== undefined) {
    if (typeof raw.nextPageToken !== 'string') return null;
    const trimmed = raw.nextPageToken.trim();
    nextPageToken = trimmed || null;
  }

  // Never accept or invent unreadTotal / unreadCount from list payload.
  return { notifications, nextPageToken };
}

export function parseMarkBusinessAdminNotificationReadResponse(
  raw: unknown
): MarkBusinessAdminNotificationReadResponse | null {
  if (!isPlainObject(raw)) return null;
  const id = parseNotificationId(raw.id);
  if (!id) return null;
  if (raw.read !== true) return null;
  const readAt = parseRequiredIso(raw.readAt);
  if (!readAt) return null;
  return { id, read: true, readAt };
}

export function formatBusinessAdminNotificationTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));
  } catch {
    return iso;
  }
}

export const BA_NOTIFICATION_STALE_DESTINATION_MESSAGE =
  'This notification’s linked request is no longer available to open. The notification is kept in your inbox.';

export const BA_NOTIFICATION_MARK_READ_FAILED_MESSAGE =
  'Could not mark this notification as read. Retry without opening the request.';

/** Portal path for an allowlisted BA destination, or null if unmappable. */
export function businessAdminNotificationDestinationPath(
  destination: BusinessAdminNotificationDestination
): string | null {
  const { recordType, requestId } = destination;
  if (recordType === BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT) {
    return `/business-owner/operations/cash-float-requests/${encodeURIComponent(requestId)}`;
  }
  if (recordType === BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT) {
    return `/business-owner/operations/agent-to-agent-liquidity/${encodeURIComponent(requestId)}`;
  }
  if (recordType === BA_NOTIFICATION_RECORD_CASH_PICKUP) {
    return `/business-owner/operations/live?id=${encodeURIComponent(requestId)}`;
  }
  return null;
}

export function applyBusinessAdminNotificationReadState(
  item: BusinessAdminNotificationListItem,
  readAt: string
): BusinessAdminNotificationListItem {
  return { ...item, read: true, readAt };
}

/** Append page rows without duplicate ids; preserve newest-first order. */
export function mergeBusinessAdminNotificationsById(
  existing: BusinessAdminNotificationListItem[],
  incoming: BusinessAdminNotificationListItem[]
): BusinessAdminNotificationListItem[] {
  const seen = new Set(existing.map((n) => n.id));
  const merged = [...existing];
  for (const row of incoming) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    merged.push(row);
  }
  return merged;
}

export function businessAdminNotificationsErrorMessage(
  kind: BusinessAdminNotificationsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as an active Business Admin to view notifications.';
    case 'permission':
      return 'You do not have permission to view Business Admin notifications.';
    case 'not_found':
      return 'Notification was not found.';
    case 'invalid_argument':
      return 'Invalid notification request.';
    case 'failed_precondition':
      return 'Notifications are not available for this Business Admin session.';
    case 'service_unavailable':
      return 'Notifications service is temporarily unavailable. Try again.';
    default:
      return 'Could not load notifications. Try again.';
  }
}

export function mapBusinessAdminNotificationsError(
  err: unknown
): BusinessAdminNotificationsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessAdminNotificationsError).message === 'string'
  ) {
    return err as BusinessAdminNotificationsError;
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

  const kindMap: Record<string, BusinessAdminNotificationsErrorKind> = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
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
      businessAdminNotificationsErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
  };
}
