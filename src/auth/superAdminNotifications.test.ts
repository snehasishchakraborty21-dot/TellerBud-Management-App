import { describe, expect, it } from 'vitest';
import {
  parseListSuperAdminNotificationsResponse,
  parseSuperAdminNotification,
  superAdminOnboardingActionPath,
} from './superAdminNotifications';

const APP = 'app_123456';
const CREATED = '2026-12-17T08:00:00.000Z';
const ID = `notif_sa_${'a'.repeat(32)}`;

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: ID,
    eventId: `onboarding_submitted_for_activation:${APP}:${CREATED}`,
    eventType: 'onboarding_submitted_for_activation',
    title: 'Onboarding submitted for activation',
    message: 'A business onboarding package is ready for activation review.',
    createdAt: CREATED,
    read: false,
    readAt: null,
    actionRoute: `/super-admin/people/business-onboarding/${APP}`,
    applicationId: APP,
    businessName: 'Cairo Stores',
    priority: 'Urgent',
    category: 'System',
    expectedCash: 100,
    ...overrides,
  };
}

describe('superAdmin notification contract parser', () => {
  it('keeps onboarding fields and drops unsupported fields', () => {
    const parsed = parseSuperAdminNotification(row());
    expect(parsed).toMatchObject({
      id: ID,
      applicationId: APP,
      businessName: 'Cairo Stores',
      read: false,
      readAt: null,
      actionRoute: `/super-admin/people/business-onboarding/${APP}`,
    });
    expect(parsed).not.toHaveProperty('priority');
    expect(parsed).not.toHaveProperty('category');
    expect(parsed).not.toHaveProperty('expectedCash');
  });

  it('rejects external and mismatched routes', () => {
    expect(
      superAdminOnboardingActionPath({
        applicationId: APP,
        actionRoute: 'https://evil.example/super-admin/people/business-onboarding/' + APP,
      })
    ).toBeNull();
    expect(
      superAdminOnboardingActionPath({
        applicationId: APP,
        actionRoute: `//evil.example/super-admin/people/business-onboarding/${APP}`,
      })
    ).toBeNull();
    expect(parseSuperAdminNotification(row({ actionRoute: 'https://evil.example/phish' }))).toBeNull();
    expect(
      parseListSuperAdminNotificationsResponse({
        notifications: [row({ actionRoute: '/super-admin/wallets/credit-customer-wallet' })],
        nextPageToken: null,
      })
    ).toBeNull();
  });

  it('rejects an unsafe business name and a read row without readAt', () => {
    expect(parseSuperAdminNotification(row({ businessName: 'owner@example.com' }))).toBeNull();
    expect(
      parseSuperAdminNotification(row({ read: true, readAt: null }))
    ).toBeNull();
    expect(
      parseSuperAdminNotification(row({ read: false, readAt: CREATED }))
    ).toBeNull();
  });
});
