/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetNotifications = vi.fn();
const mockMarkRead = vi.fn();
const mockMarkAll = vi.fn();
const mockListBa = vi.fn();
const mockMarkBa = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getNotifications: (...args: unknown[]) => mockGetNotifications(...args),
    markNotificationAsRead: (...args: unknown[]) => mockMarkRead(...args),
    markAllNotificationsAsRead: (...args: unknown[]) => mockMarkAll(...args),
    getCashFloatStatusSummary: vi.fn(async () => ({ pendingReview: 0 })),
    getWithdrawalStatusSummary: vi.fn(async () => ({ pendingReview: 0 })),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/notificationService', () => ({
  boNotificationService: {
    subscribe: () => () => undefined,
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
  markBusinessAdminNotificationRead: (...args: unknown[]) =>
    mockMarkBa(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessName: 'Live Agency',
    businessId: 'TB-BIZ-009901',
    fullName: 'Live Admin',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminLayout } from './AdminLayout';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AdminLayout live Firebase BA header notifications', () => {
  it('loads BA callables into the header bell and never mock SA/BO rows', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessName: 'Live Agency',
      businessId: 'TB-BIZ-009901',
      fullName: 'Live Admin',
    };
    mockGetNotifications.mockResolvedValue([
      {
        id: 'sa-mock',
        title: 'SA seeded alert',
        read: false,
        category: 'Operations',
        timestamp: '2026-01-01',
      },
    ]);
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

    render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <Routes>
          <Route path="/business-owner" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>Dashboard shell</div>} />
            <Route
              path="communication/notifications"
              element={<div>Notifications route</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Dashboard shell')).toBeTruthy();
    });
    expect(mockGetNotifications).not.toHaveBeenCalled();
    expect(mockListBa).toHaveBeenCalled();
    expect(screen.queryByText('SA seeded alert')).toBeNull();

    const bell = await screen.findByRole('button', {
      name: /Notifications,/i,
    });
    fireEvent.click(bell);
    await waitFor(() => {
      expect(screen.getByText('BA live alert')).toBeTruthy();
    });
    expect(screen.queryByText(/1 unread/i)).toBeNull();
  });

  it('routes View All from BA header panel to BA notifications inbox', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessName: 'Live Agency',
      businessId: 'TB-BIZ-009901',
      fullName: 'Live Admin',
    };
    mockListBa.mockResolvedValue({ notifications: [], nextPageToken: null });
    render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <Routes>
          <Route path="/business-owner" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>Dashboard shell</div>} />
            <Route
              path="communication/notifications"
              element={<div>Notifications route</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const bell = await screen.findByRole('button', {
      name: /Notifications,/i,
    });
    fireEvent.click(bell);
    const viewAll = await screen.findByRole('button', {
      name: /View All Notifications/i,
    });
    fireEvent.click(viewAll);
    await waitFor(() => {
      expect(screen.getByText('Notifications route')).toBeTruthy();
    });
  });
});
