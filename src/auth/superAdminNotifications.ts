/**
 * Strict parsers for Super Admin notification callables.
 * Extra fields are dropped. Routes that are not the onboarding path are rejected.
 */

import type {
  GetSuperAdminNotificationResponse,
  GetSuperAdminUnreadNotificationCountResponse,
  ListSuperAdminNotificationsResponse,
  MarkSuperAdminNotificationReadResponse,
  SuperAdminNotification,
  SuperAdminNotificationsError,
  SuperAdminNotificationsErrorKind,
} from '../types/superAdminNotifications';
import {
  SA_APPLICATION_ID_PATTERN,
  SA_NOTIFICATION_EVENT_ONBOARDING_SUBMITTED,
  SA_NOTIFICATION_ID_PATTERN,
  SA_NOTIFICATION_ISO_PATTERN,
  SA_NOTIFICATION_MESSAGE_ONBOARDING_SUBMITTED,
  SA_NOTIFICATION_TITLE_ONBOARDING_SUBMITTED,
  SA_ONBOARDING_ROUTE_PREFIX,
} from '../types/superAdminNotifications';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isExactSuperAdminNotificationIso(value: string): boolean {
  if (!SA_NOTIFICATION_ISO_PATTERN.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

/** Display name rules shared with the backend. Null when the name is unsafe. */
export function readSafeSuperAdminBusinessName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  if (name.length < 1 || name.length > 80) return null;
  if (name.includes('@') || name.includes('+') || /\d{6,}/.test(name)) {
    return null;
  }
  for (let index = 0; index < name.length; index += 1) {
    if (name.charCodeAt(index) < 32) return null;
  }
  return name;
}

export function superAdminOnboardingActionPath(input: {
  applicationId: string;
  actionRoute: string;
}): string | null {
  if (!SA_APPLICATION_ID_PATTERN.test(input.applicationId)) return null;
  const expected = `${SA_ONBOARDING_ROUTE_PREFIX}${input.applicationId}`;
  if (input.actionRoute !== expected) return null;
  if (
    !expected.startsWith('/') ||
    expected.startsWith('//') ||
    expected.includes('\\') ||
    expected.includes('?') ||
    expected.includes('#') ||
    expected.includes('..')
  ) {
    return null;
  }
  return expected;
}

export function parseSuperAdminNotification(
  raw: unknown
): SuperAdminNotification | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.id !== 'string' || !SA_NOTIFICATION_ID_PATTERN.test(raw.id)) {
    return null;
  }
  if (raw.eventType !== SA_NOTIFICATION_EVENT_ONBOARDING_SUBMITTED) return null;
  if (raw.title !== SA_NOTIFICATION_TITLE_ONBOARDING_SUBMITTED) return null;
  if (raw.message !== SA_NOTIFICATION_MESSAGE_ONBOARDING_SUBMITTED) return null;
  if (typeof raw.createdAt !== 'string' || !isExactSuperAdminNotificationIso(raw.createdAt)) {
    return null;
  }
  if (typeof raw.applicationId !== 'string') return null;
  if (typeof raw.eventId !== 'string') return null;
  const expectedEventId = `${SA_NOTIFICATION_EVENT_ONBOARDING_SUBMITTED}:${raw.applicationId}:${raw.createdAt}`;
  if (raw.eventId !== expectedEventId) return null;
  if (typeof raw.actionRoute !== 'string') return null;
  const actionRoute = superAdminOnboardingActionPath({
    applicationId: raw.applicationId,
    actionRoute: raw.actionRoute,
  });
  if (!actionRoute) return null;
  if (typeof raw.read !== 'boolean') return null;

  let readAt: string | null = null;
  if (raw.read) {
    if (typeof raw.readAt !== 'string' || !isExactSuperAdminNotificationIso(raw.readAt)) {
      return null;
    }
    readAt = raw.readAt;
  } else if (raw.readAt !== null) {
    return null;
  }

  let businessName: string | null = null;
  if (raw.businessName !== null) {
    businessName = readSafeSuperAdminBusinessName(raw.businessName);
    if (!businessName) return null;
  }

  return {
    id: raw.id,
    eventId: expectedEventId,
    eventType: SA_NOTIFICATION_EVENT_ONBOARDING_SUBMITTED,
    title: SA_NOTIFICATION_TITLE_ONBOARDING_SUBMITTED,
    message: SA_NOTIFICATION_MESSAGE_ONBOARDING_SUBMITTED,
    createdAt: raw.createdAt,
    read: raw.read,
    readAt,
    actionRoute,
    applicationId: raw.applicationId,
    businessName,
  };
}

export function parseListSuperAdminNotificationsResponse(
  raw: unknown
): ListSuperAdminNotificationsResponse | null {
  if (!isPlainObject(raw) || !Array.isArray(raw.notifications)) return null;
  const notifications: SuperAdminNotification[] = [];
  for (const row of raw.notifications) {
    const parsed = parseSuperAdminNotification(row);
    if (!parsed) return null;
    notifications.push(parsed);
  }
  let nextPageToken: string | null = null;
  if (raw.nextPageToken !== null && raw.nextPageToken !== undefined) {
    if (typeof raw.nextPageToken !== 'string' || raw.nextPageToken.length === 0) {
      return null;
    }
    nextPageToken = raw.nextPageToken;
  }
  return { notifications, nextPageToken };
}

export function parseGetSuperAdminNotificationResponse(
  raw: unknown
): GetSuperAdminNotificationResponse | null {
  if (!isPlainObject(raw)) return null;
  const notification = parseSuperAdminNotification(raw.notification);
  if (!notification) return null;
  return { notification };
}

export function parseGetSuperAdminUnreadNotificationCountResponse(
  raw: unknown
): GetSuperAdminUnreadNotificationCountResponse | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.unreadCount !== 'number' ||
    !Number.isSafeInteger(raw.unreadCount) ||
    raw.unreadCount < 0
  ) {
    return null;
  }
  return { unreadCount: raw.unreadCount };
}

export function parseMarkSuperAdminNotificationReadResponse(
  raw: unknown
): MarkSuperAdminNotificationReadResponse | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.id !== 'string' || !SA_NOTIFICATION_ID_PATTERN.test(raw.id)) {
    return null;
  }
  if (raw.read !== true) return null;
  if (typeof raw.readAt !== 'string' || !isExactSuperAdminNotificationIso(raw.readAt)) {
    return null;
  }
  return { id: raw.id, read: true, readAt: raw.readAt };
}

export function formatSuperAdminNotificationTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lusaka',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));
  } catch {
    return iso;
  }
}

export function superAdminNotificationsErrorMessage(
  kind: SuperAdminNotificationsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a Super Admin to view notifications.';
    case 'permission':
      return 'You do not have permission to view these notifications.';
    case 'not_found':
      return 'Notification was not found.';
    case 'invalid_argument':
      return 'Invalid notification request.';
    case 'failed_precondition':
      return 'Notification record is invalid.';
    case 'service_unavailable':
      return 'Notifications are temporarily unavailable.';
    default:
      return 'Could not load notifications.';
  }
}

export function mapSuperAdminNotificationsError(
  err: unknown
): SuperAdminNotificationsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as SuperAdminNotificationsError).message === 'string'
  ) {
    return err as SuperAdminNotificationsError;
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
  const kindMap: Record<string, SuperAdminNotificationsErrorKind> = {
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
    message: messageFromServer || superAdminNotificationsErrorMessage(kind),
  };
}
