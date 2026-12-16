import { describe, expect, it } from 'vitest';
import {
  ownerNotificationDestination,
  parseGetBusinessOwnerUnreadNotificationCountResponse,
} from './businessOwnerNotifications';

describe('parseGetBusinessOwnerUnreadNotificationCountResponse', () => {
  it('reads unreadCount and does not require an action-required total', () => {
    expect(
      parseGetBusinessOwnerUnreadNotificationCountResponse({ unreadCount: 12 })
    ).toEqual({ unreadCount: 12 });
    expect(
      parseGetBusinessOwnerUnreadNotificationCountResponse({ unreadCount: 0 })
    ).toEqual({ unreadCount: 0 });
  });

  it('rejects a missing or negative count instead of inventing zero', () => {
    const missing = () =>
      parseGetBusinessOwnerUnreadNotificationCountResponse({
        actionRequiredCount: 4,
      });
    const negative = () =>
      parseGetBusinessOwnerUnreadNotificationCountResponse({ unreadCount: -1 });
    const empty = () =>
      parseGetBusinessOwnerUnreadNotificationCountResponse(null);
    expect(missing).toThrow(/unreadCount/);
    expect(negative).toThrow(/unreadCount/);
    expect(empty).toThrow(/Empty unread/);
  });
});

describe('ownerNotificationDestination', () => {
  it('keeps an internal Owner path', () => {
    expect(
      ownerNotificationDestination('/business-owner/organization/devices')
    ).toBe('/business-owner/organization/devices');
    expect(
      ownerNotificationDestination(
        '/business-owner/operations/live?id=TB-REQ-1048'
      )
    ).toBe('/business-owner/operations/live?id=TB-REQ-1048');
  });

  it('rejects external, malformed, and out-of-scope destinations', () => {
    expect(
      ownerNotificationDestination('https://example.invalid/phish')
    ).toBeNull();
    expect(ownerNotificationDestination('//example.invalid/phish')).toBeNull();
    expect(ownerNotificationDestination('/super-admin/dashboard')).toBeNull();
    expect(
      ownerNotificationDestination('/business-owner/../super-admin/dashboard')
    ).toBeNull();
    expect(ownerNotificationDestination('javascript:alert(1)')).toBeNull();
  });
});
