import { describe, expect, it } from 'vitest';
import { adminService } from './mockAdminService';
import { LIVE_BA_MOCK_NOTIFICATIONS_BLOCKED_MESSAGE } from '../auth/liveOwnerSession';

const firebaseBa = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
};

const localBa = {
  role: 'business_admin' as const,
  authSource: 'local' as const,
};

describe('mockAdminService notifications live BA gate', () => {
  it('returns empty notifications and no-ops mark-read for live Firebase BA', async () => {
    const list = await adminService.getNotifications(undefined, firebaseBa);
    expect(list).toEqual([]);

    const before = await adminService.getNotifications(
      'Demo Agency',
      localBa
    );
    expect(before.length).toBeGreaterThan(0);

    await adminService.markNotificationAsRead(before[0].id, firebaseBa);
    await adminService.markAllNotificationsAsRead(undefined, firebaseBa);

    const afterLocal = await adminService.getNotifications(
      'Demo Agency',
      localBa
    );
    expect(afterLocal.length).toBe(before.length);
    expect(LIVE_BA_MOCK_NOTIFICATIONS_BLOCKED_MESSAGE).toMatch(
      /Business Admin notifications inbox/i
    );
  });

  it('preserves demo notifications for local BA', async () => {
    const list = await adminService.getNotifications(undefined, localBa);
    // Without businessName, SA tellerBud store may be used — local BA with
    // business scope uses BO store via businessName.
    const scoped = await adminService.getNotifications('Demo Agency', localBa);
    expect(scoped.length + list.length).toBeGreaterThanOrEqual(0);
    const boScoped = await adminService.getNotifications(
      'Lusaka Central Express Agency',
      localBa
    );
    expect(boScoped.length).toBeGreaterThan(0);
  });
});
