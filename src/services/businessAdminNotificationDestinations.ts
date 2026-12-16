/**
 * Resolve BA notification destinations via BA get callables only.
 * Mark-read must not call these. Destination actions never approve/accept/complete.
 */

import {
  BA_NOTIFICATION_STALE_DESTINATION_MESSAGE,
  businessAdminNotificationDestinationPath,
  mapBusinessAdminNotificationsError,
} from '../auth/businessAdminNotifications';
import { getBusinessAdminCashFloatRequest } from './businessAdminCashFloatService';
import { getBusinessAdminPeerCashFloatRequest } from './businessAdminPeerCashFloatService';
import { getBusinessAdminCashPickupRequest } from './businessAdminCashPickupService';
import {
  BA_NOTIFICATION_RECORD_CASH_PICKUP,
  BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
  type BusinessAdminNotificationDestination,
} from '../types/businessAdminNotifications';

export type BusinessAdminNotificationDestinationResolveResult =
  | { ok: true; path: string }
  | { ok: false; message: string };

/**
 * Validate allowlisted destination and confirm the BA can still get the record.
 * Deleted / foreign / unmappable → stale message; notification is retained by caller.
 */
export async function resolveBusinessAdminNotificationDestination(
  destination: BusinessAdminNotificationDestination
): Promise<BusinessAdminNotificationDestinationResolveResult> {
  const path = businessAdminNotificationDestinationPath(destination);
  if (!path) {
    return { ok: false, message: BA_NOTIFICATION_STALE_DESTINATION_MESSAGE };
  }

  try {
    if (destination.recordType === BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT) {
      await getBusinessAdminCashFloatRequest(destination.requestId);
      return { ok: true, path };
    }
    if (destination.recordType === BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT) {
      await getBusinessAdminPeerCashFloatRequest(destination.requestId);
      return { ok: true, path };
    }
    if (destination.recordType === BA_NOTIFICATION_RECORD_CASH_PICKUP) {
      await getBusinessAdminCashPickupRequest(destination.requestId);
      return { ok: true, path };
    }
    return { ok: false, message: BA_NOTIFICATION_STALE_DESTINATION_MESSAGE };
  } catch (err) {
    const mapped = mapBusinessAdminNotificationsError(err);
    if (
      mapped.kind === 'not_found' ||
      mapped.kind === 'permission' ||
      mapped.kind === 'invalid_argument' ||
      mapped.kind === 'failed_precondition'
    ) {
      return { ok: false, message: BA_NOTIFICATION_STALE_DESTINATION_MESSAGE };
    }
    return {
      ok: false,
      message:
        mapped.message ||
        'Could not open the linked request. The notification is kept in your inbox.',
    };
  }
}
