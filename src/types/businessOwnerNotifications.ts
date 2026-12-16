/** Business Owner notifications (us-central1 listBusinessOwnerNotifications). */

export const DEFAULT_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE = 20;
export const MAX_BUSINESS_OWNER_NOTIFICATIONS_PAGE_SIZE = 50;

/** Known live notification types that map to System / devices. */
export const BUSINESS_OWNER_DEVICE_DECOMMISSION_TYPES = [
  'DEVICE_DECOMMISSIONED',
  'DEVICE_DECOMMISSION',
  'DEVICE_DECOMMISSION_NOTIFICATION',
] as const;

export type BusinessOwnerDeviceDecommissionType =
  (typeof BUSINESS_OWNER_DEVICE_DECOMMISSION_TYPES)[number];

export interface BusinessOwnerNotificationListItem {
  notificationId: string;
  title: string;
  message: string;
  /** ISO-8601 timestamp when present. */
  createdAt: string | null;
  read: boolean;
  actionRequired: boolean;
  category: string | null;
  priority: string | null;
  relatedReference: string | null;
  businessId: string | null;
  businessName: string | null;
  agentId: string | null;
  agentName: string | null;
  /** Backend type / event discriminator when present. */
  notificationType: string | null;
  deviceId: string | null;
  actionType: string | null;
  actionUrl: string | null;
}

export interface ListBusinessOwnerNotificationsResponse {
  notifications: BusinessOwnerNotificationListItem[];
  nextPageToken: string | null;
}

/**
 * Server list filters for Business Owner notification tabs.
 * All: omit every flag. Only one flag should be set when filtering.
 */
export interface ListBusinessOwnerNotificationsFilter {
  unreadOnly?: boolean;
  readOnly?: boolean;
  actionRequiredOnly?: boolean;
}

export interface SetBusinessOwnerNotificationReadInput {
  notificationId: string;
  read: boolean;
}

export interface SetBusinessOwnerNotificationReadResponse {
  id: string;
  read: boolean;
}

export interface MarkAllBusinessOwnerNotificationsReadInput {
  /** Server continuation from a prior incomplete batch; omit on first call. */
  continuationToken?: string | null;
}

export interface MarkAllBusinessOwnerNotificationsReadResponse {
  complete: boolean;
  continuationToken: string | null;
}

export interface GetBusinessOwnerNotificationCountsResponse {
  /** Non-negative integer total (including 0). */
  unreadCount: number;
  /** Non-negative integer total (including 0). */
  actionRequiredCount: number;
}

/** Badge total from getBusinessOwnerUnreadNotificationCount. */
export interface GetBusinessOwnerUnreadNotificationCountResponse {
  /** Non-negative integer total (including 0). */
  unreadCount: number;
}

export type BusinessOwnerNotificationsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'aborted'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerNotificationsError {
  kind: BusinessOwnerNotificationsErrorKind;
  message: string;
  code?: string;
}
