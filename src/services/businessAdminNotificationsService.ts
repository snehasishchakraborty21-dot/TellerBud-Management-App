import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminNotificationsError,
  parseListBusinessAdminNotificationsResponse,
  parseMarkBusinessAdminNotificationReadResponse,
} from '../auth/businessAdminNotifications';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminNotificationsError,
  ListBusinessAdminNotificationsResponse,
  MarkBusinessAdminNotificationReadInput,
  MarkBusinessAdminNotificationReadResponse,
} from '../types/businessAdminNotifications';
import {
  BA_NOTIFICATION_ID_PATTERN,
  DEFAULT_BA_NOTIFICATIONS_PAGE_SIZE,
  MAX_BA_NOTIFICATIONS_PAGE_SIZE,
} from '../types/businessAdminNotifications';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Notifications require a live Business Admin session.',
    } satisfies BusinessAdminNotificationsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Admin to view notifications.',
      code: 'unauthenticated',
    } satisfies BusinessAdminNotificationsError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_NOTIFICATIONS_PAGE_SIZE, 1),
    MAX_BA_NOTIFICATIONS_PAGE_SIZE
  );
}

/**
 * Business Admin: one page of `listBusinessAdminNotifications` (us-central1).
 * Newest-first cursor pages. Never uses Owner notification callables.
 * Never invents unread totals.
 */
export async function listBusinessAdminNotifications(input?: {
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListBusinessAdminNotificationsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminNotifications'
    );
    const result = await callable(payload);
    const parsed = parseListBusinessAdminNotificationsResponse(result.data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Notifications response could not be parsed.',
      } satisfies BusinessAdminNotificationsError;
    }
    return parsed;
  } catch (err) {
    throw mapBusinessAdminNotificationsError(err);
  }
}

/**
 * Business Admin: `markBusinessAdminNotificationRead` (us-central1).
 * Marks the recipient row read only — never mutates the destination request.
 */
export async function markBusinessAdminNotificationRead(
  input: MarkBusinessAdminNotificationReadInput
): Promise<MarkBusinessAdminNotificationReadResponse> {
  const notificationId = input.notificationId.trim();
  if (!notificationId || !BA_NOTIFICATION_ID_PATTERN.test(notificationId)) {
    throw {
      kind: 'invalid_argument',
      message: 'notificationId is required and must be a valid id.',
    } satisfies BusinessAdminNotificationsError;
  }
  try {
    await assertSignedInBusinessAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'markBusinessAdminNotificationRead'
    );
    const result = await callable({ notificationId });
    const parsed = parseMarkBusinessAdminNotificationReadResponse(result.data);
    if (!parsed) {
      throw {
        kind: 'service_unavailable',
        message: 'Mark-read response could not be parsed.',
      } satisfies BusinessAdminNotificationsError;
    }
    return parsed;
  } catch (err) {
    throw mapBusinessAdminNotificationsError(err);
  }
}
