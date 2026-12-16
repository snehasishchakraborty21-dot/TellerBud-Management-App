/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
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
  it('gates Notifications list and detail', () => {
    render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/notifications']}
      >
        <NotificationsPage />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { name: /Notifications unavailable/i })
    ).toBeTruthy();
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
      screen.getByRole('heading', { name: /Notifications unavailable/i })
    ).toBeTruthy();
  });

  it('gates System Settings', () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/settings']}>
        <SystemSettingsPage />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { name: /System Settings unavailable/i })
    ).toBeTruthy();
  });

  it('uses authSource for live-to-demo gate switching', async () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/settings']}>
        <SystemSettingsPage />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', {
        name: /System Settings unavailable/i,
      })
    ).toBeTruthy();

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
