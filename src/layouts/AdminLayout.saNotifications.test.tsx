/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SA_NOTIFICATIONS_CHANGED_EVENT } from '../types/superAdminNotifications';

const mockGetNotifications = vi.fn();
const mockMarkAll = vi.fn();
const mockCount = vi.fn();
const mockMark = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getNotifications: (...args: unknown[]) => mockGetNotifications(...args),
    markNotificationAsRead: vi.fn(),
    markAllNotificationsAsRead: (...args: unknown[]) => mockMarkAll(...args),
    getCashFloatStatusSummary: vi.fn(async () => ({ pendingReview: 0 })),
    getWithdrawalStatusSummary: vi.fn(async () => ({ pendingReview: 0 })),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/notificationService', () => ({
  boNotificationService: { subscribe: () => () => undefined },
}));

vi.mock('../services/tellerBudNotificationService', () => ({
  tellerBudNotificationService: { subscribe: () => () => undefined },
}));

vi.mock('../services/businessOnboardingService', () => ({
  businessOnboardingService: {
    getSummary: () => ({ attentionCount: 0 }),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/superAdminNotificationsService', () => ({
  getSuperAdminUnreadNotificationCount: (...args: unknown[]) => mockCount(...args),
  markSuperAdminNotificationRead: (...args: unknown[]) => mockMark(...args),
  listSuperAdminNotifications: vi.fn(),
  getSuperAdminNotification: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Admin',
    uid: 'sa-1',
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

describe('AdminLayout live Super Admin notification bell', () => {
  it('shows the server unread count, hides demo rows, and refreshes after mark read', async () => {
    mockGetNotifications.mockResolvedValue([
      {
        id: 'demo-1',
        title: 'SA seeded alert',
        read: false,
        category: 'System',
        priority: 'Urgent',
        timestamp: '2026-01-01',
      },
    ]);
    mockCount
      .mockResolvedValueOnce({ unreadCount: 4 })
      .mockResolvedValueOnce({ unreadCount: 3 });

    render(
      <MemoryRouter initialEntries={['/super-admin/dashboard']}>
        <Routes>
          <Route path="/super-admin" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>Dashboard shell</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const bell = await screen.findByRole('button', { name: 'Notifications, 4 unread' });
    expect(mockGetNotifications).not.toHaveBeenCalled();
    fireEvent.click(bell);
    expect(screen.getAllByText('4 unread').length).toBeGreaterThan(0);
    expect(screen.queryByText('SA seeded alert')).toBeNull();
    expect(screen.queryByRole('button', { name: /Mark All/i })).toBeNull();
    expect(screen.queryByText(/Urgent/i)).toBeNull();

    window.dispatchEvent(new Event(SA_NOTIFICATIONS_CHANGED_EVENT));
    expect(await screen.findByRole('button', { name: 'Notifications, 3 unread' })).toBeTruthy();
    expect(mockCount).toHaveBeenCalledTimes(2);
    expect(mockMarkAll).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getAllByText('3 unread').length).toBeGreaterThan(0));
  });
});
