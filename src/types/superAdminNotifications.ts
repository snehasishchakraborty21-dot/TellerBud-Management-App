/**
 * Live Super Admin notification contract.
 * listSuperAdminNotifications, getSuperAdminNotification,
 * getSuperAdminUnreadNotificationCount, markSuperAdminNotificationRead.
 * One onboarding-submitted event. No cash, priority, or category fields.
 */

export const SA_NOTIFICATION_ID_PATTERN = /^notif_sa_[a-f0-9]{32}$/;
export const SA_APPLICATION_ID_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;
export const SA_NOTIFICATION_ISO_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export const SA_NOTIFICATION_EVENT_ONBOARDING_SUBMITTED =
  'onboarding_submitted_for_activation' as const;
export const SA_NOTIFICATION_TITLE_ONBOARDING_SUBMITTED =
  'Onboarding submitted for activation';
export const SA_NOTIFICATION_MESSAGE_ONBOARDING_SUBMITTED =
  'A business onboarding package is ready for activation review.';

export const SA_ONBOARDING_ROUTE_PREFIX =
  '/super-admin/people/business-onboarding/';

export const DEFAULT_SA_NOTIFICATIONS_PAGE_SIZE = 20;
export const MAX_SA_NOTIFICATIONS_PAGE_SIZE = 50;

export const SA_NOTIFICATIONS_CHANGED_EVENT =
  'tellerbud:super-admin-notifications-changed';

export interface SuperAdminNotification {
  id: string;
  eventId: string;
  eventType: typeof SA_NOTIFICATION_EVENT_ONBOARDING_SUBMITTED;
  title: typeof SA_NOTIFICATION_TITLE_ONBOARDING_SUBMITTED;
  message: typeof SA_NOTIFICATION_MESSAGE_ONBOARDING_SUBMITTED;
  createdAt: string;
  read: boolean;
  readAt: string | null;
  actionRoute: string;
  applicationId: string;
  businessName: string | null;
}

export interface ListSuperAdminNotificationsInput {
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListSuperAdminNotificationsResponse {
  notifications: SuperAdminNotification[];
  nextPageToken: string | null;
}

export interface GetSuperAdminNotificationResponse {
  notification: SuperAdminNotification;
}

export interface GetSuperAdminUnreadNotificationCountResponse {
  unreadCount: number;
}

export interface MarkSuperAdminNotificationReadInput {
  notificationId: string;
}

export interface MarkSuperAdminNotificationReadResponse {
  id: string;
  read: true;
  readAt: string;
}

export type SuperAdminNotificationsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface SuperAdminNotificationsError {
  kind: SuperAdminNotificationsErrorKind;
  message: string;
  code?: string;
}
