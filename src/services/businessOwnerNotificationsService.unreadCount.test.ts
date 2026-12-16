import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'owner-auth-1' }));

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

import { getBusinessOwnerUnreadNotificationCount } from './businessOwnerNotificationsService';

describe('getBusinessOwnerUnreadNotificationCount', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'owner-auth-1' });
  });

  it('calls the unread-count callable with an empty payload', async () => {
    mockCallable.mockResolvedValue({ data: { unreadCount: 12 } });
    await expect(getBusinessOwnerUnreadNotificationCount()).resolves.toEqual({
      unreadCount: 12,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerUnreadNotificationCount'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
  });

  it('does not turn a counts payload that lacks unreadCount into zero', async () => {
    mockCallable.mockResolvedValue({ data: { actionRequiredCount: 3 } });
    await expect(getBusinessOwnerUnreadNotificationCount()).rejects.toMatchObject(
      { kind: 'service_unavailable' }
    );
  });
});
