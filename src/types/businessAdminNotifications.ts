/**
 * Business Admin in-app notifications
 * (listBusinessAdminNotifications / markBusinessAdminNotificationRead in us-central1).
 *
 * Backend recordType values (from tellerbud_backend business_admin_notifications.ts):
 * - owner_cash_float_request
 * - peer_cash_float_request
 * - cash_pickup_request
 *
 * Read state is per-recipient. No unread total is returned by list — never invent one.
 */

export const DEFAULT_BA_NOTIFICATIONS_PAGE_SIZE = 20;
export const MAX_BA_NOTIFICATIONS_PAGE_SIZE = 50;

/** Matches backend NOTIFICATION_ID_PATTERN. */
export const BA_NOTIFICATION_ID_PATTERN = /^[A-Za-z0-9_-]{8,160}$/;

export const BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT =
  'owner_cash_float_request' as const;
export const BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT =
  'peer_cash_float_request' as const;
export const BA_NOTIFICATION_RECORD_CASH_PICKUP =
  'cash_pickup_request' as const;

export const BA_NOTIFICATION_RECORD_TYPES = [
  BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_CASH_PICKUP,
] as const;

export type BusinessAdminNotificationRecordType =
  (typeof BA_NOTIFICATION_RECORD_TYPES)[number];

export interface BusinessAdminNotificationDestination {
  recordType: BusinessAdminNotificationRecordType;
  requestId: string;
}

export interface BusinessAdminNotificationListItem {
  id: string;
  eventType: string;
  title: string;
  message: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
  destination: BusinessAdminNotificationDestination;
}

export interface ListBusinessAdminNotificationsResponse {
  notifications: BusinessAdminNotificationListItem[];
  nextPageToken: string | null;
}

export interface MarkBusinessAdminNotificationReadInput {
  notificationId: string;
}

export interface MarkBusinessAdminNotificationReadResponse {
  id: string;
  read: true;
  readAt: string;
}

export type BusinessAdminNotificationsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminNotificationsError {
  kind: BusinessAdminNotificationsErrorKind;
  message: string;
  code?: string;
}
