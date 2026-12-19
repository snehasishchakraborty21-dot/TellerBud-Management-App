/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGet = vi.fn();
const mockMark = vi.fn();
const mockDemoGetById = vi.fn(() => {
  throw new Error('demo notification detail must not load');
});

vi.mock('../services/superAdminNotificationsService', () => ({
  getSuperAdminNotification: (...args: unknown[]) => mockGet(...args),
  markSuperAdminNotificationRead: (...args: unknown[]) => mockMark(...args),
  listSuperAdminNotifications: vi.fn(),
  getSuperAdminUnreadNotificationCount: vi.fn(),
}));

vi.mock('../services/tellerBudNotificationService', () => ({
  tellerBudNotificationService: {
    getById: () => mockDemoGetById(),
    subscribe: () => () => undefined,
    recordViewed: vi.fn(),
    markAsRead: vi.fn(),
    markAsUnread: vi.fn(),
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

import { NotificationDetailsPage } from './NotificationDetailsPage';

const CREATED = '2026-12-17T08:00:00.000Z';
const ORIGINAL_READ_AT = '2026-12-17T09:15:00.000Z';
const ID = `notif_sa_${'c'.repeat(32)}`;
const OTHER = `notif_sa_${'d'.repeat(32)}`;
const APP = 'app_123456';

function notification(id = ID) {
  return {
    id,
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
  };
}

function renderDetail(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/super-admin/configuration/notifications/${id}`]}>
      <Routes>
        <Route
          path="/super-admin/configuration/notifications/:notificationId"
          element={<NotificationDetailsPage />}
        />
        <Route
          path="/super-admin/people/business-onboarding/:applicationId"
          element={<div>Onboarding application</div>}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('live Super Admin notification detail', () => {
  it('loads the route id directly and again on remount', async () => {
    mockGet.mockResolvedValue({ notification: notification() });
    const view = renderDetail(ID);
    expect(await screen.findByText('Cairo Stores')).toBeTruthy();
    expect(screen.getByText(APP)).toBeTruthy();
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    expect(screen.getAllByText('Unread').length).toBeGreaterThan(0);
    expect(mockGet).toHaveBeenCalledWith(ID);
    expect(mockDemoGetById).not.toHaveBeenCalled();
    view.unmount();
    renderDetail(ID);
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
  });

  it('shows not-found for a missing id without demo content', async () => {
    mockGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Notification was not found.',
    });
    const view = renderDetail(ID);
    expect(await screen.findByRole('heading', { name: 'Notification was not found.' })).toBeTruthy();
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    expect(screen.queryByText('Cairo Stores')).toBeNull();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(mockDemoGetById).not.toHaveBeenCalled();
  });

  it('does not call get or show another row for an invalid id', () => {
    renderDetail('TB-NTF-001');
    expect(screen.getByRole('heading', { name: 'Notification was not found.' })).toBeTruthy();
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockDemoGetById).not.toHaveBeenCalled();
  });

  it('hides a response whose id does not match the route', async () => {
    mockGet.mockResolvedValue({
      notification: notification(OTHER),
    });
    renderDetail(ID);
    expect(await screen.findByRole('heading', { name: 'Notification was not found.' })).toBeTruthy();
    expect(screen.queryByText('Cairo Stores')).toBeNull();
  });

  it('keeps the original readAt when mark read is repeated', async () => {
    mockGet.mockResolvedValue({ notification: notification() });
    mockMark.mockResolvedValue({ id: ID, read: true, readAt: ORIGINAL_READ_AT });
    renderDetail(ID);
    expect(await screen.findByText('Cairo Stores')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mark read' }));
    await waitFor(() => {
      expect(document.querySelector(`time[datetime="${ORIGINAL_READ_AT}"]`)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mark read' }));
    await waitFor(() => expect(mockMark).toHaveBeenCalledTimes(2));
    expect(document.querySelectorAll(`time[datetime="${ORIGINAL_READ_AT}"]`)).toHaveLength(1);
  });

  it('opens the validated onboarding route from detail', async () => {
    mockGet.mockResolvedValue({ notification: notification() });
    renderDetail(ID);
    fireEvent.click(await screen.findByRole('button', { name: 'Open onboarding' }));
    expect(await screen.findByText('Onboarding application')).toBeTruthy();
  });
});
