import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth: vi.fn(() => ({ currentUser: { uid: 'sa-uid' } })),
    mockGetFirebaseFunctions: vi.fn(() => ({ region: 'us-central1' })),
    mockIsFirebaseClientConfigured: vi.fn(() => true),
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  getSuperAdminNotification,
  getSuperAdminUnreadNotificationCount,
  listSuperAdminNotifications,
  markSuperAdminNotificationRead,
} from './superAdminNotificationsService';

const APP = 'app_123456';
const CREATED = '2026-12-17T08:00:00.000Z';
const READ_AT = '2026-12-17T09:15:00.000Z';
const ID = `notif_sa_${'b'.repeat(32)}`;

function row() {
  return {
    id: ID,
    eventId: `onboarding_submitted_for_activation:${APP}:${CREATED}`,
    eventType: 'onboarding_submitted_for_activation',
    title: 'Onboarding submitted for activation',
    message: 'A business onboarding package is ready for activation review.',
    createdAt: CREATED,
    read: true,
    readAt: READ_AT,
    actionRoute: `/super-admin/people/business-onboarding/${APP}`,
    applicationId: APP,
    businessName: 'Cairo Stores',
    priority: 'Urgent',
  };
}

describe('superAdminNotificationsService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with pageSize and pageToken only', async () => {
    mockCallable.mockResolvedValue({
      data: { notifications: [row()], nextPageToken: 'cursor-2' },
    });
    const page = await listSuperAdminNotifications({
      pageSize: 20,
      pageToken: 'cursor-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'listSuperAdminNotifications'
    );
    expect(mockCallable).toHaveBeenCalledWith({ pageSize: 20, pageToken: 'cursor-1' });
    const payload = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).not.toHaveProperty('businessId');
    expect(payload).not.toHaveProperty('search');
    expect(payload).not.toHaveProperty('category');
    expect(page.notifications[0]).not.toHaveProperty('priority');
    expect(page.nextPageToken).toBe('cursor-2');
  });

  it('counts unread with an empty payload', async () => {
    mockCallable.mockResolvedValue({ data: { unreadCount: 4 } });
    const count = await getSuperAdminUnreadNotificationCount();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'getSuperAdminUnreadNotificationCount'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(count.unreadCount).toBe(4);
  });

  it('gets and marks one notification by id', async () => {
    mockCallable.mockResolvedValueOnce({ data: { notification: row() } });
    const loaded = await getSuperAdminNotification(ID);
    expect(mockCallable).toHaveBeenCalledWith({ notificationId: ID });
    expect(loaded.notification.readAt).toBe(READ_AT);

    mockCallable.mockResolvedValueOnce({
      data: { id: ID, read: true, readAt: READ_AT },
    });
    const marked = await markSuperAdminNotificationRead({ notificationId: ID });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'markSuperAdminNotificationRead'
    );
    expect(marked).toEqual({ id: ID, read: true, readAt: READ_AT });
  });

  it('does not call get for an invalid notification id', async () => {
    await expect(getSuperAdminNotification('TB-NTF-001')).rejects.toMatchObject({
      kind: 'invalid_argument',
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
