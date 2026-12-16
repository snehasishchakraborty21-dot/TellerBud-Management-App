import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerNotificationsError,
  parseGetBusinessOwnerNotificationCountsResponse,
  parseGetBusinessOwnerUnreadNotificationCountResponse,
  parseListBusinessOwnerNotificationsResponse,
  parseMarkAllBusinessOwnerNotificationsReadResponse,
  parseSetBusinessOwnerNotificationReadResponse,
} from '../auth/businessOwnerNotifications';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerNotificationsError,
  GetBusinessOwnerNotificationCountsResponse,
  GetBusinessOwnerUnreadNotificationCountResponse,
  ListBusinessOwnerNotificationsFilter,
  ListBusinessOwnerNotificationsResponse,
  MarkAllBusinessOwnerNotificationsReadInput,
  MarkAllBusinessOwnerNotificationsReadResponse,
  SetBusinessOwnerNotificationReadInput,
  SetBusinessOwnerNotificationReadResponse,
} from '../types/businessOwnerNotifications';
import {
  DEFAULT_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE,
  MAX_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE,
} from '../types/businessOwnerNotifications';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Notifications require a live Business Owner session.',
    } satisfies BusinessOwnerNotificationsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Owner to view notifications.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerNotificationsError;
  }
}

/**
 * Business Owner: one page of `listBusinessOwnerNotifications`.
 * Business and Owner come from the session. Tab filters:
 * All — omit flags; Unread — unreadOnly; Read — readOnly;
 * Action Required — actionRequiredOnly (read and unread).
 */
export async function listBusinessOwnerNotificationsPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
} & ListBusinessOwnerNotificationsFilter): Promise<ListBusinessOwnerNotificationsResponse> {
  try {
    await assertSignedInOwnerSession();
    const pageSize = Math.min(
      Math.max(
        input?.pageSize ?? DEFAULT_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE,
        1
      ),
      MAX_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    if (input?.unreadOnly === true) payload.unreadOnly = true;
    if (input?.readOnly === true) payload.readOnly = true;
    if (input?.actionRequiredOnly === true) {
      payload.actionRequiredOnly = true;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerNotifications'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerNotificationsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerNotificationsError(err);
  }
}

/** Business Owner: `setBusinessOwnerNotificationRead`. */
export async function setBusinessOwnerNotificationRead(
  input: SetBusinessOwnerNotificationReadInput
): Promise<SetBusinessOwnerNotificationReadResponse> {
  const notificationId = input.notificationId.trim();
  if (!notificationId) {
    throw {
      kind: 'invalid_argument',
      message: 'notificationId is required.',
    } satisfies BusinessOwnerNotificationsError;
  }
  if (typeof input.read !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: 'read must be a boolean.',
    } satisfies BusinessOwnerNotificationsError;
  }
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'setBusinessOwnerNotificationRead'
    );
    const result = await callable({
      notificationId,
      read: input.read,
    });
    return parseSetBusinessOwnerNotificationReadResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerNotificationsError(err);
  }
}

/**
 * Business Owner: one batch of `markAllBusinessOwnerNotificationsRead`.
 * Call with no token first; pass each returned continuationToken until complete.
 */
export async function markAllBusinessOwnerNotificationsRead(
  input?: MarkAllBusinessOwnerNotificationsReadInput
): Promise<MarkAllBusinessOwnerNotificationsReadResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {};
    const token = (input?.continuationToken || '').trim();
    if (token) payload.continuationToken = token;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'markAllBusinessOwnerNotificationsRead'
    );
    const result = await callable(payload);
    return parseMarkAllBusinessOwnerNotificationsReadResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerNotificationsError(err);
  }
}

/**
 * Business Owner: `getBusinessOwnerNotificationCounts`.
 * Session-scoped unread + action-required totals; send an empty payload.
 */
export async function getBusinessOwnerNotificationCounts(): Promise<GetBusinessOwnerNotificationCountsResponse> {
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerNotificationCounts'
    );
    const result = await callable({});
    return parseGetBusinessOwnerNotificationCountsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerNotificationsError(err);
  }
}

/**
 * Business Owner header badge: `getBusinessOwnerUnreadNotificationCount`.
 * Empty payload. Unread total only — not the five-row preview.
 */
export async function getBusinessOwnerUnreadNotificationCount(): Promise<GetBusinessOwnerUnreadNotificationCountResponse> {
  try {
    await assertSignedInOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerUnreadNotificationCount'
    );
    const result = await callable({});
    return parseGetBusinessOwnerUnreadNotificationCountResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerNotificationsError(err);
  }
}
