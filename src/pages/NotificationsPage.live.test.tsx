/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SA_NOTIFICATIONS_CHANGED_EVENT } from '../types/superAdminNotifications';

const mockList = vi.fn();
const mockMark = vi.fn();
const mockDemoGetAll = vi.fn<() => unknown[]>(() => {
  throw new Error('demo notifications must not load');
});

vi.mock('../services/superAdminNotificationsService', () => ({
  listSuperAdminNotifications: (...args: unknown[]) => mockList(...args),
  markSuperAdminNotificationRead: (...args: unknown[]) => mockMark(...args),
  getSuperAdminNotification: vi.fn(),
  getSuperAdminUnreadNotificationCount: vi.fn(),
}));

vi.mock('../services/tellerBudNotificationService', () => ({
  tellerBudNotificationService: {
    getAll: () => mockDemoGetAll(),
    getSummaryMetrics: () => ({ total: 0, unread: 0, actionRequired: 0, criticalAlerts: 0 }),
    subscribe: () => () => undefined,
    markAsRead: vi.fn(),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-1',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { NotificationsPage } from './NotificationsPage';

const CREATED = '2026-12-17T08:00:00.000Z';
const ORIGINAL_READ_AT = '2026-12-17T09:15:00.000Z';
const ID_A = `notif_sa_${'a'.repeat(32)}`;
const ID_B = `notif_sa_${'b'.repeat(32)}`;

function row(id: string, applicationId: string, businessName: string) {
  return {
    id,
    eventId: `onboarding_submitted_for_activation:${applicationId}:${CREATED}`,
    eventType: 'onboarding_submitted_for_activation',
    title: 'Onboarding submitted for activation',
    message: 'A business onboarding package is ready for activation review.',
    createdAt: CREATED,
    read: false,
    readAt: null,
    actionRoute: `/super-admin/people/business-onboarding/${applicationId}`,
    applicationId,
    businessName,
  };
}

function renderList() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/configuration/notifications']}>
      <Routes>
        <Route path="/super-admin/configuration/notifications" element={<NotificationsPage />} />
        <Route
          path="/super-admin/people/business-onboarding/:applicationId"
          element={<div>Onboarding application</div>}
        />
        <Route path="/super-admin/wallets/credit-customer-wallet" element={<div>Wallet home</div>} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  mockList.mockReset();
  mockMark.mockReset();
  mockDemoGetAll.mockReset();
  mockDemoGetAll.mockImplementation(() => {
    throw new Error('demo notifications must not load');
  });
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-1',
  };
});

describe('live Super Admin notifications list', () => {
  it('shows an empty inbox without demo controls', async () => {
    mockList.mockResolvedValue({ notifications: [], nextPageToken: null });
    renderList();
    expect(await screen.findByText('No notifications')).toBeTruthy();
    expect(screen.queryByPlaceholderText(/Search notification/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Mark All/i })).toBeNull();
    expect(screen.queryByText(/Resolve/i)).toBeNull();
    expect(screen.queryByLabelText(/From date/i)).toBeNull();
    expect(mockDemoGetAll).not.toHaveBeenCalled();
  });

  it('shows a populated page and loads the next cursor page', async () => {
    mockList
      .mockResolvedValueOnce({
        notifications: [row(ID_A, 'app_123456', 'Cairo Stores')],
        nextPageToken: 'cursor-2',
      })
      .mockResolvedValueOnce({
        notifications: [row(ID_B, 'app_654321', 'Ndola Shop')],
        nextPageToken: null,
      });
    renderList();
    expect(await screen.findByText('Cairo Stores')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Ndola Shop')).toBeTruthy();
    expect(mockList).toHaveBeenNthCalledWith(1, { pageSize: 20 });
    expect(mockList).toHaveBeenNthCalledWith(2, { pageSize: 20, pageToken: 'cursor-2' });
    expect(screen.getByText('Cairo Stores')).toBeTruthy();
  });

  it('shows an error and retries without the empty state', async () => {
    mockList
      .mockRejectedValueOnce({ kind: 'service_unavailable', message: 'Notifications are temporarily unavailable.' })
      .mockResolvedValueOnce({ notifications: [], nextPageToken: null });
    renderList();
    expect(await screen.findByText('Notifications are temporarily unavailable.')).toBeTruthy();
    expect(screen.queryByText('No notifications')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No notifications')).toBeTruthy();
    expect(mockList).toHaveBeenCalledTimes(2);
  });

  it('marks one row read twice and keeps the original readAt', async () => {
    mockList.mockResolvedValue({
      notifications: [row(ID_A, 'app_123456', 'Cairo Stores')],
      nextPageToken: null,
    });
    mockMark.mockResolvedValue({ id: ID_A, read: true, readAt: ORIGINAL_READ_AT });
    const spy = vi.spyOn(window, 'dispatchEvent');
    renderList();
    expect(await screen.findByText('Cairo Stores')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Mark read' });
    fireEvent.click(button);
    await waitFor(() => {
      expect(document.querySelector(`time[datetime="${ORIGINAL_READ_AT}"]`)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mark read' }));
    await waitFor(() => expect(mockMark).toHaveBeenCalledTimes(2));
    expect(mockMark).toHaveBeenNthCalledWith(1, { notificationId: ID_A });
    expect(mockMark).toHaveBeenNthCalledWith(2, { notificationId: ID_A });
    expect(document.querySelectorAll(`time[datetime="${ORIGINAL_READ_AT}"]`)).toHaveLength(1);
    expect(spy.mock.calls.some(([event]) => (event as Event).type === SA_NOTIFICATIONS_CHANGED_EVENT)).toBe(
      true
    );
    spy.mockRestore();
  });

  it('opens only the validated onboarding route', async () => {
    mockList.mockResolvedValue({
      notifications: [row(ID_A, 'app_123456', 'Cairo Stores')],
      nextPageToken: null,
    });
    renderList();
    fireEvent.click(await screen.findByRole('button', { name: 'Open onboarding' }));
    expect(await screen.findByText('Onboarding application')).toBeTruthy();
    expect(screen.queryByText('Wallet home')).toBeNull();
  });

  it('does not navigate when the action route is not the onboarding path', async () => {
    mockList.mockResolvedValue({
      notifications: [
        {
          ...row(ID_A, 'app_123456', 'Cairo Stores'),
          actionRoute: 'https://evil.example/phish',
        },
      ],
      nextPageToken: null,
    });
    renderList();
    expect(await screen.findByText('Onboarding link unavailable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open onboarding' })).toBeNull();
    expect(screen.queryByText('Onboarding application')).toBeNull();
  });

  it('keeps local demo notifications off the live callable', () => {
    authState.currentUser = { role: 'super_admin', authSource: 'local', uid: 'local-1' };
    mockDemoGetAll.mockReturnValueOnce([]);
    renderList();
    expect(screen.getByPlaceholderText(/Search notification/i)).toBeTruthy();
    expect(mockList).not.toHaveBeenCalled();
  });
});
