import { httpsCallable } from 'firebase/functions';
import {
  mapSuperAdminNotificationsError,
  parseGetSuperAdminNotificationResponse,
  parseGetSuperAdminUnreadNotificationCountResponse,
  parseListSuperAdminNotificationsResponse,
  parseMarkSuperAdminNotificationReadResponse,
} from '../auth/superAdminNotifications';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  GetSuperAdminNotificationResponse,
  GetSuperAdminUnreadNotificationCountResponse,
  ListSuperAdminNotificationsInput,
  ListSuperAdminNotificationsResponse,
  MarkSuperAdminNotificationReadInput,
  MarkSuperAdminNotificationReadResponse,
  SuperAdminNotificationsError,
} from '../types/superAdminNotifications';
import {
  DEFAULT_SA_NOTIFICATIONS_PAGE_SIZE,
  MAX_SA_NOTIFICATIONS_PAGE_SIZE,
  SA_NOTIFICATION_ID_PATTERN,
} from '../types/superAdminNotifications';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message: 'Firebase is not configured. Notifications require a live Super Admin session.',
    } satisfies SuperAdminNotificationsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as a Super Admin to view notifications.',
      code: 'unauthenticated',
    } satisfies SuperAdminNotificationsError;
  }
}

function clampPageSize(pageSize?: number): number {
  if (pageSize === undefined) return DEFAULT_SA_NOTIFICATIONS_PAGE_SIZE;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_SA_NOTIFICATIONS_PAGE_SIZE) {
    throw {
      kind: 'invalid_argument',
      message: `pageSize must be an integer from 1 to ${MAX_SA_NOTIFICATIONS_PAGE_SIZE}.`,
    } satisfies SuperAdminNotificationsError;
  }
  return pageSize;
}

function assertNotificationId(notificationId: string): string {
  const trimmed = notificationId.trim();
  if (!SA_NOTIFICATION_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'notificationId is invalid.',
      code: 'invalid-argument',
    } satisfies SuperAdminNotificationsError;
  }
  return trimmed;
}

export async function listSuperAdminNotifications(
  input?: ListSuperAdminNotificationsInput
): Promise<ListSuperAdminNotificationsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const payload: { pageSize: number; pageToken?: string } = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    const callable = httpsCallable(getFirebaseFunctions(), 'listSuperAdminNotifications');
    const result = await callable(payload);
    const parsed = parseListSuperAdminNotificationsResponse(result.data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Notifications response could not be parsed.',
      } satisfies SuperAdminNotificationsError;
    }
    return parsed;
  } catch (err) {
    throw mapSuperAdminNotificationsError(err);
  }
}

export async function getSuperAdminNotification(
  notificationId: string
): Promise<GetSuperAdminNotificationResponse> {
  const id = assertNotificationId(notificationId);
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(getFirebaseFunctions(), 'getSuperAdminNotification');
    const result = await callable({ notificationId: id });
    const parsed = parseGetSuperAdminNotificationResponse(result.data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Notification response could not be parsed.',
      } satisfies SuperAdminNotificationsError;
    }
    if (parsed.notification.id !== id) {
      throw {
        kind: 'not_found',
        message: 'Notification was not found.',
        code: 'not-found',
      } satisfies SuperAdminNotificationsError;
    }
    return parsed;
  } catch (err) {
    throw mapSuperAdminNotificationsError(err);
  }
}

export async function getSuperAdminUnreadNotificationCount(): Promise<GetSuperAdminUnreadNotificationCountResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getSuperAdminUnreadNotificationCount'
    );
    const result = await callable({});
    const parsed = parseGetSuperAdminUnreadNotificationCountResponse(result.data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Unread count response could not be parsed.',
      } satisfies SuperAdminNotificationsError;
    }
    return parsed;
  } catch (err) {
    throw mapSuperAdminNotificationsError(err);
  }
}

export async function markSuperAdminNotificationRead(
  input: MarkSuperAdminNotificationReadInput
): Promise<MarkSuperAdminNotificationReadResponse> {
  const notificationId = assertNotificationId(input.notificationId);
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'markSuperAdminNotificationRead'
    );
    const result = await callable({ notificationId });
    const parsed = parseMarkSuperAdminNotificationReadResponse(result.data);
    if (!parsed || parsed.id !== notificationId) {
      throw {
        kind: 'service_unavailable',
        message: 'Mark-read response could not be parsed.',
      } satisfies SuperAdminNotificationsError;
    }
    return parsed;
  } catch (err) {
    throw mapSuperAdminNotificationsError(err);
  }
}
