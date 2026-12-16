/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BusinessOwnerDateProvider } from '../context/BusinessOwnerDateContext';
import type { BusinessOwnerNotificationListItem } from '../types/businessOwnerNotifications';

const mockGetNotifications = vi.fn();
const mockMarkRead = vi.fn();
const mockMarkAllMock = vi.fn();
const mockListBa = vi.fn();
const mockMarkBa = vi.fn();
const mockListOwner = vi.fn();
const mockUnreadCount = vi.fn();
const mockSetOwnerRead = vi.fn();
const mockMarkAllOwner = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getNotifications: (...args: unknown[]) => mockGetNotifications(...args),
    markNotificationAsRead: (...args: unknown[]) => mockMarkRead(...args),
    markAllNotificationsAsRead: (...args: unknown[]) => mockMarkAllMock(...args),
    getCashFloatStatusSummary: vi.fn(async () => ({ pendingReview: 0 })),
    getWithdrawalStatusSummary: vi.fn(async () => ({ pendingReview: 0 })),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/notificationService', () => ({
  boNotificationService: {
    subscribe: () => () => undefined,
    getNotificationById: vi.fn(),
    toggleRead: vi.fn(),
  },
}));

vi.mock('../services/tellerBudNotificationService', () => ({
  tellerBudNotificationService: {
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessOnboardingService', () => ({
  businessOnboardingService: {
    getSummary: () => ({ attentionCount: 0 }),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessAdminNotificationsService', () => ({
  listBusinessAdminNotifications: (...args: unknown[]) => mockListBa(...args),
  markBusinessAdminNotificationRead: (...args: unknown[]) => mockMarkBa(...args),
}));

vi.mock('../services/businessOwnerNotificationsService', () => ({
  listBusinessOwnerNotificationsPage: (...args: unknown[]) =>
    mockListOwner(...args),
  getBusinessOwnerUnreadNotificationCount: (...args: unknown[]) =>
    mockUnreadCount(...args),
  setBusinessOwnerNotificationRead: (...args: unknown[]) =>
    mockSetOwnerRead(...args),
  markAllBusinessOwnerNotificationsRead: (...args: unknown[]) =>
    mockMarkAllOwner(...args),
}));

vi.mock('../services/businessOwnerBusinessProfileService', () => ({
  getBusinessOwnerBusinessProfile: vi.fn(async () => ({
    profile: {
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      ownerName: 'Live Owner',
      logoUrl: '',
    },
  })),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'owner-a',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Owner',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminLayout } from './AdminLayout';

function ownerRow(
  overrides: Partial<BusinessOwnerNotificationListItem> = {}
): BusinessOwnerNotificationListItem {
  return {
    notificationId: 'note-unread',
    title: 'Owner preview row',
    message: 'Preview body',
    createdAt: '2026-08-14T10:00:00.000Z',
    read: false,
    actionRequired: false,
    category: 'System',
    priority: 'Important',
    relatedReference: null,
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    agentId: null,
    agentName: null,
    notificationType: null,
    deviceId: null,
    actionType: 'View System',
    actionUrl: '/business-owner/organization/devices',
    ...overrides,
  };
}

function renderShell() {
  return render(
    <BusinessOwnerDateProvider>
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <Routes>
          <Route path="/business-owner" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>Dashboard shell</div>} />
            <Route
              path="organization/devices"
              element={<div>Devices route</div>}
            />
            <Route
              path="communication/notifications"
              element={<div>Notifications route</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </BusinessOwnerDateProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    uid: 'owner-a',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Owner',
  };
});

describe('AdminLayout live Firebase Owner header notifications', () => {
  it('shows server unread 12 with one unread preview row and does not use mock data', async () => {
    mockGetNotifications.mockResolvedValue([
      {
        id: 'mock-row',
        title: 'Mock bell row',
        read: false,
        category: 'Operations',
        timestamp: 'now',
      },
    ]);
    mockListOwner.mockResolvedValue({
      notifications: [
        ownerRow(),
        ownerRow({
          notificationId: 'note-read',
          title: 'Owner read row',
          read: true,
        }),
      ],
      nextPageToken: null,
    });
    mockUnreadCount.mockResolvedValue({ unreadCount: 12 });

    renderShell();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Notifications, 12 unread' })
      ).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 12 unread' })
    );
    expect(mockListOwner).toHaveBeenCalledWith({ pageSize: 5 });
    expect(mockUnreadCount).toHaveBeenCalledWith();
    expect(mockGetNotifications).not.toHaveBeenCalled();
    expect(screen.getByText('Owner preview row')).toBeTruthy();
    expect(screen.getByText('Owner read row')).toBeTruthy();
    expect(screen.queryByText('Mock bell row')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Notifications, 1 unread' })
    ).toBeNull();
  });

  it('shows a loading preview before an empty live list', async () => {
    let resolveList: (value: unknown) => void = () => undefined;
    let resolveCount: (value: unknown) => void = () => undefined;
    mockListOwner.mockReturnValue(
      new Promise((resolve) => {
        resolveList = resolve;
      })
    );
    mockUnreadCount.mockReturnValue(
      new Promise((resolve) => {
        resolveCount = resolve;
      })
    );

    renderShell();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Notifications, loading unread count',
      })
    );
    expect(screen.getByText('Loading notifications…')).toBeTruthy();
    expect(screen.queryByText('No notifications.')).toBeNull();
    expect(screen.queryByText('No active notifications')).toBeNull();

    resolveList({ notifications: [], nextPageToken: null });
    resolveCount({ unreadCount: 0 });
    await waitFor(() => {
      expect(screen.getByText('No notifications.')).toBeTruthy();
    });
    expect(
      screen.getByRole('button', { name: 'Notifications, 0 unread' })
    ).toBeTruthy();
    expect(screen.queryByText('No active notifications')).toBeNull();
  });

  it('marks a row read, refreshes, then opens a validated Owner route', async () => {
    const calls: string[] = [];
    mockListOwner.mockImplementation(async () => {
      calls.push('list');
      return {
        notifications: [ownerRow()],
        nextPageToken: null,
      };
    });
    mockUnreadCount.mockImplementation(async () => {
      calls.push('count');
      return { unreadCount: 12 };
    });
    mockSetOwnerRead.mockImplementation(async () => {
      calls.push('set');
      return { id: 'note-unread', read: true };
    });

    renderShell();
    await screen.findByRole('button', { name: 'Notifications, 12 unread' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 12 unread' })
    );
    fireEvent.click(await screen.findByText('Owner preview row'));

    await waitFor(() => {
      expect(screen.getByText('Devices route')).toBeTruthy();
    });
    expect(mockSetOwnerRead).toHaveBeenCalledWith({
      notificationId: 'note-unread',
      read: true,
    });
    const setAt = calls.indexOf('set');
    expect(calls.slice(setAt, setAt + 3)).toEqual(['set', 'list', 'count']);
    expect(mockMarkRead).not.toHaveBeenCalled();
    expect(mockMarkBa).not.toHaveBeenCalled();
  });

  it('rejects an unsafe actionUrl after mark-read without leaving the Owner page', async () => {
    mockListOwner.mockResolvedValue({
      notifications: [
        ownerRow({ actionUrl: 'https://example.invalid/phish' }),
      ],
      nextPageToken: null,
    });
    mockUnreadCount.mockResolvedValue({ unreadCount: 12 });
    mockSetOwnerRead.mockResolvedValue({ id: 'note-unread', read: true });

    renderShell();
    await screen.findByRole('button', { name: 'Notifications, 12 unread' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 12 unread' })
    );
    fireEvent.click(await screen.findByText('Owner preview row'));

    await waitFor(() => {
      expect(
        screen.getByText('This notification does not open an Owner page.')
      ).toBeTruthy();
    });
    expect(screen.getByText('Dashboard shell')).toBeTruthy();
    expect(screen.queryByText('Devices route')).toBeNull();
    expect(mockSetOwnerRead).toHaveBeenCalledTimes(1);
  });

  it('follows Mark All continuation until complete and keeps a non-zero refreshed count', async () => {
    mockListOwner.mockResolvedValue({
      notifications: [ownerRow()],
      nextPageToken: null,
    });
    mockUnreadCount
      .mockResolvedValueOnce({ unreadCount: 12 })
      .mockResolvedValueOnce({ unreadCount: 3 });
    mockMarkAllOwner
      .mockResolvedValueOnce({
        complete: false,
        continuationToken: 'tok-2',
      })
      .mockResolvedValueOnce({
        complete: true,
        continuationToken: null,
      });

    renderShell();
    await screen.findByRole('button', { name: 'Notifications, 12 unread' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 12 unread' })
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark All as Read' })
    );

    await waitFor(() => {
      expect(mockMarkAllOwner).toHaveBeenCalledTimes(2);
    });
    expect(mockMarkAllOwner.mock.calls[0][0]).toEqual({});
    expect(mockMarkAllOwner.mock.calls[1][0]).toEqual({
      continuationToken: 'tok-2',
    });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Notifications, 3 unread' })
      ).toBeTruthy();
    });
    expect(
      screen.queryByRole('button', { name: 'Notifications, 0 unread' })
    ).toBeNull();
  });

  it('keeps the failed batch token, shows the refreshed remaining count, and retries with that token', async () => {
    mockListOwner.mockResolvedValue({
      notifications: [ownerRow()],
      nextPageToken: null,
    });
    mockUnreadCount
      .mockResolvedValueOnce({ unreadCount: 12 })
      .mockResolvedValueOnce({ unreadCount: 7 })
      .mockResolvedValue({ unreadCount: 7 });
    mockMarkAllOwner
      .mockResolvedValueOnce({
        complete: false,
        continuationToken: 'tok-2',
      })
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'Batch failed.',
      })
      .mockResolvedValueOnce({
        complete: true,
        continuationToken: null,
      });

    renderShell();
    await screen.findByRole('button', { name: 'Notifications, 12 unread' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 12 unread' })
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark All as Read' })
    );

    await waitFor(() => {
      expect(screen.getByText(/Unread remaining: 7/)).toBeTruthy();
    });
    expect(screen.getByText(/saved batch/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Notifications, 7 unread' })
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Notifications, 0 unread' })
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry mark all' }));
    await waitFor(() => {
      expect(mockMarkAllOwner).toHaveBeenCalledTimes(3);
    });
    expect(mockMarkAllOwner.mock.calls[2][0]).toEqual({
      continuationToken: 'tok-2',
    });
  });

  it('shows list and count failures without mock rows or an invented badge', async () => {
    mockGetNotifications.mockResolvedValue([
      {
        id: 'mock-row',
        title: 'Mock bell row',
        read: false,
        category: 'Operations',
        timestamp: 'now',
      },
    ]);
    mockListOwner.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Notification list failed.',
    });
    mockUnreadCount.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'Unread count failed.',
    });

    renderShell();
    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Notifications, unread count unavailable',
        })
      ).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Notifications, unread count unavailable',
      })
    );
    expect(screen.getByText(/Notification list failed/)).toBeTruthy();
    expect(screen.getByText(/Unread count failed/)).toBeTruthy();
    expect(screen.queryByText('Mock bell row')).toBeNull();
    expect(screen.queryByText('No notifications.')).toBeNull();
    expect(mockGetNotifications).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Notifications, 0 unread' })
    ).toBeNull();
  });

  it('ignores a stale list after the Owner session changes', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockListOwner.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    mockUnreadCount.mockResolvedValue({ unreadCount: 1 });
    const view = renderShell();

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'owner-b',
      businessId: 'TB-BIZ-000222',
    };
    mockListOwner.mockResolvedValue({
      notifications: [ownerRow({ title: 'Fresh preview' })],
      nextPageToken: null,
    });
    mockUnreadCount.mockResolvedValue({ unreadCount: 4 });
    view.rerender(
      <BusinessOwnerDateProvider>
        <MemoryRouter initialEntries={['/business-owner/dashboard']}>
          <Routes>
            <Route path="/business-owner" element={<AdminLayout />}>
              <Route path="dashboard" element={<div>Dashboard shell</div>} />
              <Route
                path="organization/devices"
                element={<div>Devices route</div>}
              />
              <Route
                path="communication/notifications"
                element={<div>Notifications route</div>}
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </BusinessOwnerDateProvider>
    );

    resolveFirst({
      notifications: [ownerRow({ title: 'Stale preview' })],
      nextPageToken: null,
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Notifications, 4 unread' })
      ).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 4 unread' })
    );
    expect(await screen.findByText('Fresh preview')).toBeTruthy();
    expect(screen.queryByText('Stale preview')).toBeNull();
  });

  it('keeps a local demo Owner on the mock bell', async () => {
    authState.currentUser = {
      ...authState.currentUser,
      authSource: 'local',
    };
    mockGetNotifications.mockResolvedValue([
      {
        id: 'demo-row',
        title: 'Demo bell row',
        read: false,
        category: 'Operations',
        timestamp: 'now',
      },
    ]);

    renderShell();
    await waitFor(() => {
      expect(mockGetNotifications).toHaveBeenCalled();
    });
    expect(mockListOwner).not.toHaveBeenCalled();
    expect(mockUnreadCount).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Notifications, 1 unread' })
    );
    expect(screen.getByText('Demo bell row')).toBeTruthy();
  });

  it('does not call Owner notification callables for a live Business Admin', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      uid: 'ba-a',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      fullName: 'Live Admin',
    };
    mockListBa.mockResolvedValue({
      notifications: [
        {
          id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
          eventType: 'ba_owner_cash_float_pending_review',
          title: 'BA live alert',
          message: 'Cash pending',
          read: false,
          readAt: null,
          createdAt: '2026-08-14T10:00:00.000Z',
          destination: {
            recordType: 'owner_cash_float_request',
            requestId: 'TB-CFR-000001',
          },
        },
      ],
      nextPageToken: null,
    });

    renderShell();
    await waitFor(() => {
      expect(mockListBa).toHaveBeenCalledWith({ pageSize: 5 });
    });
    expect(mockListOwner).not.toHaveBeenCalled();
    expect(mockUnreadCount).not.toHaveBeenCalled();
    expect(mockSetOwnerRead).not.toHaveBeenCalled();
    expect(mockMarkAllOwner).not.toHaveBeenCalled();
    expect(mockGetNotifications).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Notifications,/i }));
    expect(await screen.findByText('BA live alert')).toBeTruthy();
  });
});
