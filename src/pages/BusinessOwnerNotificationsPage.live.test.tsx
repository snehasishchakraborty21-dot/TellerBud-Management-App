/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetBO = vi.fn();
const mockGetCounts = vi.fn();
const mockListLive = vi.fn();
const mockListBa = vi.fn();
const mockMarkBa = vi.fn();

vi.mock('../services/notificationService', () => ({
  boNotificationService: {
    getBONotifications: (...args: unknown[]) => mockGetBO(...args),
    getCounts: (...args: unknown[]) => mockGetCounts(...args),
    subscribe: () => () => undefined,
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    toggleRead: vi.fn(),
    getNotificationById: vi.fn(),
  },
}));

vi.mock('../services/businessOwnerNotificationsService', () => ({
  listBusinessOwnerNotificationsPage: (...args: unknown[]) =>
    mockListLive(...args),
  getBusinessOwnerNotificationCounts: vi.fn(),
  setBusinessOwnerNotificationRead: vi.fn(),
  markAllBusinessOwnerNotificationsRead: vi.fn(),
}));

vi.mock('../services/businessAdminNotificationsService', () => ({
  listBusinessAdminNotifications: (...args: unknown[]) => mockListBa(...args),
  markBusinessAdminNotificationRead: (...args: unknown[]) =>
    mockMarkBa(...args),
}));

vi.mock('../services/businessAdminNotificationDestinations', () => ({
  resolveBusinessAdminNotificationDestination: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Admin',
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessOwnerNotificationsPage } from './BusinessOwnerNotificationsPage';

function renderPage(
  path = '/business-owner/communication/notifications'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/communication/notifications"
          element={<BusinessOwnerNotificationsPage />}
        />
        <Route
          path="/business-owner/notifications"
          element={<BusinessOwnerNotificationsPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Admin',
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
  };
  mockGetBO.mockReturnValue([
    {
      id: 'NOTIF-DEMO',
      title: 'Demo Cash / Float Request',
      message: 'ZMW 8,000 seeded',
      category: 'Cash / Float Requests',
      read: false,
      actionRequired: true,
    },
  ]);
  mockGetCounts.mockReturnValue({
    all: 1,
    unread: 1,
    actionRequired: 1,
    read: 0,
  });
  mockListLive.mockResolvedValue({ notifications: [], nextPageToken: null });
  mockListBa.mockResolvedValue({ notifications: [], nextPageToken: null });
});

describe('BusinessOwnerNotificationsPage live Firebase Business Admin', () => {
  it('mounts BA inbox without mock rows or Owner notification callables', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Refresh notifications/i })).toBeTruthy();
    });
    expect(mockListBa).toHaveBeenCalled();
    expect(mockGetBO).not.toHaveBeenCalled();
    expect(mockListLive).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Cash / Float Request')).toBeNull();
    expect(screen.queryByText(/Notifications unavailable/i)).toBeNull();
    expect(
      screen.queryByRole('heading', { name: /^Notifications$/i })
    ).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('button', { name: /Refresh notifications/i })
        .closest('.w-full')
    ).toBeTruthy();
    cleanup();

    renderPage('/business-owner/notifications');
    await waitFor(() => {
      expect(mockListBa).toHaveBeenCalled();
    });
    expect(mockGetBO).not.toHaveBeenCalled();
  });

  it('clears mock inbox when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      fullName: 'Demo Admin',
      uid: 'local-1',
      businessAdminId: undefined as unknown as string,
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetBO).toHaveBeenCalled();
    });
    expect(screen.getByText('Demo Cash / Float Request')).toBeTruthy();

    mockGetBO.mockClear();
    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      fullName: 'Live Admin',
      uid: 'ba-1',
      businessAdminId: 'TB-BAD-000001',
    };
    renderPage();
    await waitFor(() => {
      expect(mockListBa).toHaveBeenCalled();
    });
    expect(mockGetBO).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Cash / Float Request')).toBeNull();
  });
});

describe('BusinessOwnerNotificationsPage Owner live regression', () => {
  it('uses Owner notifications callable for live Firebase Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      fullName: 'Live Owner',
      uid: 'owner-1',
      businessAdminId: undefined as unknown as string,
    };
    renderPage();
    await waitFor(() => {
      expect(mockListLive).toHaveBeenCalled();
    });
    expect(mockGetBO).not.toHaveBeenCalled();
    expect(mockListBa).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-\\[1600px\\]')).toBeNull();
    expect(screen.queryByText(/^Overview$/)).toBeNull();
  });

  it('keeps live Owner empty, loading, and error states inside the full-width shell', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      fullName: 'Live Owner',
      uid: 'owner-1',
      businessAdminId: undefined as unknown as string,
    };
    let resolveList: (value: unknown) => void = () => undefined;
    mockListLive.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Loading notifications')).toBeTruthy();
    });
    resolveList({ notifications: [], nextPageToken: null });
    await waitFor(() => {
      expect(screen.getByText('No notifications found')).toBeTruthy();
    });
    expect(
      screen.getByText('There are no notifications for this Business yet.')
    ).toBeTruthy();

    cleanup();
    mockListLive.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Notifications are temporarily unavailable.',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Unable to load notifications')).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /^Retry$/i })).toBeTruthy();
  });

  it('keeps live Owner unread rows and read actions on the populated inbox', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      fullName: 'Live Owner',
      uid: 'owner-1',
      businessAdminId: undefined as unknown as string,
    };
    mockListLive.mockResolvedValue({
      notifications: [
        {
          notificationId: 'notif_bo_1',
          title: 'Cash pickup assigned',
          message: 'A request was assigned to your Business.',
          createdAt: '2026-12-17T02:00:00.000Z',
          read: false,
          actionRequired: true,
          category: 'Live Operations',
          priority: 'Important',
          relatedReference: 'TB-CPR-000001',
          businessId: 'TB-BIZ-009901',
          businessName: 'Live Agency',
          agentId: null,
          agentName: null,
          notificationType: null,
          deviceId: null,
          actionType: 'View Request',
          actionUrl: '/business-owner/operations/live',
        },
      ],
      nextPageToken: null,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash pickup assigned')).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Mark All as Read/i })).toBeTruthy();
    expect(mockGetBO).not.toHaveBeenCalled();
  });
});
