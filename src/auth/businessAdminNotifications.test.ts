import { describe, expect, it } from 'vitest';
import {
  BA_NOTIFICATION_STALE_DESTINATION_MESSAGE,
  applyBusinessAdminNotificationReadState,
  businessAdminNotificationDestinationPath,
  isBusinessAdminNotificationRecordType,
  mergeBusinessAdminNotificationsById,
  parseBusinessAdminDestinationRequestId,
  parseBusinessAdminNotificationDestination,
  parseBusinessAdminNotificationListItem,
  parseListBusinessAdminNotificationsResponse,
  parseMarkBusinessAdminNotificationReadResponse,
} from './businessAdminNotifications';
import {
  BA_NOTIFICATION_RECORD_CASH_PICKUP,
  BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
} from '../types/businessAdminNotifications';

function sampleRow(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
    eventType: 'ba_owner_cash_float_pending_review',
    title: 'Cash / Float pending review',
    message: 'A Cash request awaits Owner review.',
    read: false,
    readAt: null,
    createdAt: '2026-08-14T10:00:00.000Z',
    destination: {
      recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
      requestId: 'TB-CFR-000001',
    },
    customerPhone: '+260977001122',
    secret: 'drop-me',
    ...overrides,
  };
}

describe('businessAdminNotifications parsers', () => {
  it('parses allowlisted list rows and drops privacy extras', () => {
    const parsed = parseBusinessAdminNotificationListItem(sampleRow());
    expect(parsed).toEqual({
      id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
      eventType: 'ba_owner_cash_float_pending_review',
      title: 'Cash / Float pending review',
      message: 'A Cash request awaits Owner review.',
      read: false,
      readAt: null,
      createdAt: '2026-08-14T10:00:00.000Z',
      destination: {
        recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
        requestId: 'TB-CFR-000001',
      },
    });
    expect(parsed && 'customerPhone' in parsed).toBe(false);
    expect(parsed && 'secret' in parsed).toBe(false);
  });

  it('rejects unread totals and invalid destinations', () => {
    expect(
      parseListBusinessAdminNotificationsResponse({
        notifications: [sampleRow()],
        nextPageToken: null,
        unreadTotal: 9,
      })
    ).toEqual({
      notifications: [parseBusinessAdminNotificationListItem(sampleRow())],
      nextPageToken: null,
    });

    expect(
      parseBusinessAdminNotificationListItem(
        sampleRow({
          destination: {
            recordType: 'unknown_type',
            requestId: 'TB-CFR-000001',
          },
        })
      )
    ).toBeNull();

    expect(
      parseBusinessAdminNotificationListItem(
        sampleRow({
          destination: {
            recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
            requestId: null,
          },
        })
      )
    ).toBeNull();

    expect(
      parseBusinessAdminNotificationDestination({
        recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
        requestId: 'TB-ATL-000042',
        customerName: 'Jane',
      })
    ).toEqual({
      recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
      requestId: 'TB-ATL-000042',
    });
  });

  it('validates requestId shapes per recordType', () => {
    expect(
      parseBusinessAdminDestinationRequestId(
        BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
        'TB-CFR-000001'
      )
    ).toBe('TB-CFR-000001');
    expect(
      parseBusinessAdminDestinationRequestId(
        BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
        'TB-ATL-000042'
      )
    ).toBe('TB-ATL-000042');
    expect(
      parseBusinessAdminDestinationRequestId(
        BA_NOTIFICATION_RECORD_CASH_PICKUP,
        'req_abc-123'
      )
    ).toBe('req_abc-123');
    expect(
      parseBusinessAdminDestinationRequestId(
        BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
        'TB-ATL-000042'
      )
    ).toBeNull();
    expect(isBusinessAdminNotificationRecordType(null)).toBe(false);
  });

  it('maps destination paths for all three allowlisted types', () => {
    expect(
      businessAdminNotificationDestinationPath({
        recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
        requestId: 'TB-CFR-000001',
      })
    ).toBe('/business-owner/operations/cash-float-requests/TB-CFR-000001');
    expect(
      businessAdminNotificationDestinationPath({
        recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
        requestId: 'TB-ATL-000042',
      })
    ).toBe(
      '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000042'
    );
    expect(
      businessAdminNotificationDestinationPath({
        recordType: BA_NOTIFICATION_RECORD_CASH_PICKUP,
        requestId: 'req_abc-123',
      })
    ).toBe('/business-owner/operations/live?id=req_abc-123');
    expect(BA_NOTIFICATION_STALE_DESTINATION_MESSAGE).toMatch(/no longer available/i);
  });

  it('parses mark-read and merges pages without duplicate ids', () => {
    expect(
      parseMarkBusinessAdminNotificationReadResponse({
        id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
        read: true,
        readAt: '2026-08-14T11:00:00.000Z',
        extra: true,
      })
    ).toEqual({
      id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
      read: true,
      readAt: '2026-08-14T11:00:00.000Z',
    });
    expect(
      parseMarkBusinessAdminNotificationReadResponse({
        id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
        read: false,
        readAt: '2026-08-14T11:00:00.000Z',
      })
    ).toBeNull();

    const a = parseBusinessAdminNotificationListItem(sampleRow())!;
    const b = parseBusinessAdminNotificationListItem(
      sampleRow({
        id: 'notif_ba_peer_TB-ATL-000042_TB-BAD-000001',
        destination: {
          recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
          requestId: 'TB-ATL-000042',
        },
      })
    )!;
    expect(mergeBusinessAdminNotificationsById([a], [a, b])).toEqual([a, b]);
    expect(
      applyBusinessAdminNotificationReadState(a, '2026-08-14T11:00:00.000Z')
    ).toMatchObject({ read: true, readAt: '2026-08-14T11:00:00.000Z' });
  });
});
