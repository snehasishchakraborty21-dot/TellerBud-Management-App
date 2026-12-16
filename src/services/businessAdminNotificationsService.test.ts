import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'ba-auth-1' }));

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({
    get currentUser() {
      return mockCurrentUser();
    },
  }),
}));

import {
  listBusinessAdminNotifications,
  markBusinessAdminNotificationRead,
} from './businessAdminNotificationsService';
import { BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT } from '../types/businessAdminNotifications';

const sampleRow = {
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
};

describe('businessAdminNotificationsService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'ba-auth-1' });
  });

  it('lists via listBusinessAdminNotifications only', async () => {
    mockCallable.mockResolvedValue({
      data: { notifications: [sampleRow], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessAdminNotifications({ pageSize: 10 });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminNotifications'
    );
    expect(mockCallable).toHaveBeenCalledWith({ pageSize: 10 });
    expect(page.notifications).toHaveLength(1);
    expect(page.nextPageToken).toBe('tok-2');
    expect(
      mockHttpsCallable.mock.calls.some(
        (c) => c[1] === 'listBusinessOwnerNotifications'
      )
    ).toBe(false);
  });

  it('marks read via markBusinessAdminNotificationRead only', async () => {
    mockCallable.mockResolvedValue({
      data: {
        id: sampleRow.id,
        read: true,
        readAt: '2026-08-14T11:00:00.000Z',
      },
    });
    const result = await markBusinessAdminNotificationRead({
      notificationId: sampleRow.id,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'markBusinessAdminNotificationRead'
    );
    expect(result.read).toBe(true);
    expect(
      mockHttpsCallable.mock.calls.some(
        (c) => c[1] === 'setBusinessOwnerNotificationRead'
      )
    ).toBe(false);
  });

  it('rejects unauthenticated sessions', async () => {
    mockCurrentUser.mockReturnValue(null as unknown as { uid: string });
    await expect(listBusinessAdminNotifications()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
  });
});
