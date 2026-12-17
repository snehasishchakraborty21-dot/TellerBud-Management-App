/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

const notificationCalls = vi.hoisted(() => ({
  list: vi.fn(async (_input?: unknown) => ({ notifications: [], nextPageToken: null })),
  get: vi.fn(async (_notificationId?: string) => undefined),
}));

vi.mock('../services/superAdminNotificationsService', () => ({
  listSuperAdminNotifications: (input?: unknown) => notificationCalls.list(input),
  getSuperAdminNotification: (notificationId?: string) =>
    notificationCalls.get(notificationId),
  getSuperAdminUnreadNotificationCount: vi.fn(async () => ({ unreadCount: 0 })),
  markSuperAdminNotificationRead: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../services/systemSettingsService', () => ({
  systemSettingsService: {
    getSettings: () => {
      throw new Error('systemSettingsService must not read for live SA');
    },
    getHistory: () => {
      throw new Error('systemSettingsService must not read for live SA');
    },
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/tellerBudNotificationService', () => ({
  tellerBudNotificationService: {
    getAll: () => {
      throw new Error('tellerBudNotificationService must not read for live SA');
    },
    getById: () => {
      throw new Error('tellerBudNotificationService must not read for live SA');
    },
    getSummaryMetrics: () => {
      throw new Error('tellerBudNotificationService must not read for live SA');
    },
    subscribe: () => () => undefined,
  },
}));

import { NotificationsPage } from './NotificationsPage';
import { NotificationDetailsPage } from './NotificationDetailsPage';
import { SystemSettingsPage } from './SystemSettingsPage';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
  };
});

describe('live Super Admin Configuration unavailable pages (post-23A)', () => {
  it('uses the live Notifications inbox and does not fall back to demo', async () => {
    render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/notifications']}
      >
        <NotificationsPage />
      </MemoryRouter>
    );
    expect(await screen.findByRole('heading', { name: 'Notifications' })).toBeTruthy();
    expect(await screen.findByText('No notifications')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Notifications unavailable/i })).toBeNull();
    expect(notificationCalls.list).toHaveBeenCalled();
    cleanup();

    render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/configuration/notifications/TB-NTF-001',
        ]}
      >
        <Routes>
          <Route
            path="/super-admin/configuration/notifications/:notificationId"
            element={<NotificationDetailsPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { name: 'Notification was not found.' })
    ).toBeTruthy();
    expect(notificationCalls.get).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(notificationCalls.get).not.toHaveBeenCalled();
    });
  });

  it('shows the live System Settings hub without demo settings', () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/settings']}>
        <SystemSettingsPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'System Settings' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Vendors' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Save/i })).toBeNull();
    expect(screen.queryByRole('heading', { name: /System Settings unavailable/i })).toBeNull();
  });

  it('uses authSource for live-to-demo gate switching', async () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/settings']}>
        <SystemSettingsPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'System Settings' })).toBeTruthy();

    const { isLiveFirebaseSuperAdminSession } = await import(
      '../auth/liveSuperAdminSession'
    );
    expect(
      isLiveFirebaseSuperAdminSession({
        role: 'super_admin',
        authSource: 'firebase',
      })
    ).toBe(true);
    expect(
      isLiveFirebaseSuperAdminSession({
        role: 'super_admin',
        authSource: 'local',
      })
    ).toBe(false);
  });
});
