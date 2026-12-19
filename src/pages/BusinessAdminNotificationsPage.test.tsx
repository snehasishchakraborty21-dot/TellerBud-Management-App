/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockList = vi.fn();
const mockMarkRead = vi.fn();
const mockResolve = vi.fn();

vi.mock('../services/businessAdminNotificationsService', () => ({
  listBusinessAdminNotifications: (...args: unknown[]) => mockList(...args),
  markBusinessAdminNotificationRead: (...args: unknown[]) =>
    mockMarkRead(...args),
}));

vi.mock('../services/businessAdminNotificationDestinations', () => ({
  resolveBusinessAdminNotificationDestination: (...args: unknown[]) =>
    mockResolve(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Admin',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessAdminNotificationsPage } from './BusinessAdminNotificationsPage';
import {
  BA_NOTIFICATION_RECORD_CASH_PICKUP,
  BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
  BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
} from '../types/businessAdminNotifications';
import { BA_NOTIFICATION_STALE_DESTINATION_MESSAGE } from '../auth/businessAdminNotifications';

function row(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
    eventType: 'ba_owner_cash_float_pending_review',
    title: 'Cash / Float pending review',
    message: 'A Cash request awaits Owner review.',
    read: false,
    readAt: null,
    createdAt: '2026-08-14T10:00:00.000Z',
    destination: {
      recordType: BA_NOTIFICATION_RECORD_OWNER_CASH_FLOAT,
      requestId: 'TB-CFR-000001',
    },
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/business-owner/communication/notifications']}>
      <Routes>
        <Route
          path="/business-owner/communication/notifications"
          element={<BusinessAdminNotificationsPage />}
        />
        <Route
          path="/business-owner/operations/cash-float-requests/:requestId"
          element={<div>Cash Float Detail</div>}
        />
        <Route
          path="/business-owner/operations/agent-to-agent-liquidity/:requestId"
          element={<div>Peer Detail</div>}
        />
        <Route
          path="/business-owner/operations/live"
          element={<div>Cash Pickup Detail</div>}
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
    uid: 'ba-1',
    businessAdminId: 'TB-BAD-000001',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Admin',
  };
  mockList.mockResolvedValue({ notifications: [], nextPageToken: null });
  mockMarkRead.mockResolvedValue({
    id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
    read: true,
    readAt: '2026-08-14T11:00:00.000Z',
  });
  mockResolve.mockResolvedValue({
    ok: true,
    path: '/business-owner/operations/cash-float-requests/TB-CFR-000001',
  });
});

describe('BusinessAdminNotificationsPage', () => {
  it('shows empty state without inventing unread totals', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/No notifications yet/i)).toBeTruthy();
    });
    expect(screen.queryByText(/unread/i)).toBeNull();
    expect(mockList).toHaveBeenCalled();
    expect(
      screen.queryByRole('heading', { name: /^Notifications$/i })
    ).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Refresh notifications/i }).closest('.w-full')
    ).toBeTruthy();
  });

  it('shows error with Retry', async () => {
    mockList.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Notifications service is temporarily unavailable. Try again.',
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/temporarily unavailable/i)
      ).toBeTruthy();
    });
    mockList.mockResolvedValue({ notifications: [], nextPageToken: null });
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));
    await waitFor(() => {
      expect(screen.getByText(/No notifications yet/i)).toBeTruthy();
    });
  });

  it('paginates with Load More', async () => {
    mockList
      .mockResolvedValueOnce({
        notifications: [row()],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        notifications: [
          row({
            id: 'notif_ba_peer_TB-ATL-000042_TB-BAD-000001',
            title: 'Peer matched',
            destination: {
              recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
              requestId: 'TB-ATL-000042',
            },
          }),
        ],
        nextPageToken: null,
      });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash / Float pending review')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /Load More/i }));
    await waitFor(() => {
      expect(screen.getByText('Peer matched')).toBeTruthy();
    });
    expect(mockList).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageToken: 'page-2' })
    );
  });

  it('marks unread then routes Owner Cash/Float destination', async () => {
    mockList.mockResolvedValue({
      notifications: [row()],
      nextPageToken: null,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash / Float pending review')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Cash / Float pending review'));
    await waitFor(() => {
      expect(mockMarkRead).toHaveBeenCalledWith({
        notificationId: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
      });
      expect(screen.getByText('Cash Float Detail')).toBeTruthy();
    });
  });

  it('routes Peer and Cash Pickup destinations', async () => {
    mockList.mockResolvedValue({
      notifications: [
        row({
          id: 'notif_ba_peer_TB-ATL-000042_TB-BAD-000001',
          title: 'Peer matched',
          read: true,
          readAt: '2026-08-14T10:30:00.000Z',
          destination: {
            recordType: BA_NOTIFICATION_RECORD_PEER_CASH_FLOAT,
            requestId: 'TB-ATL-000042',
          },
        }),
      ],
      nextPageToken: null,
    });
    mockResolve.mockResolvedValue({
      ok: true,
      path: '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000042',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Peer matched')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Peer matched'));
    await waitFor(() => {
      expect(screen.getByText('Peer Detail')).toBeTruthy();
    });
    expect(mockMarkRead).not.toHaveBeenCalled();

    cleanup();
    mockList.mockResolvedValue({
      notifications: [
        row({
          id: 'notif_ba_cp_req_abc-123_TB-BAD-000001',
          title: 'Pickup assigned',
          read: true,
          readAt: '2026-08-14T10:30:00.000Z',
          destination: {
            recordType: BA_NOTIFICATION_RECORD_CASH_PICKUP,
            requestId: 'req_abc-123',
          },
        }),
      ],
      nextPageToken: null,
    });
    mockResolve.mockResolvedValue({
      ok: true,
      path: '/business-owner/operations/live?id=req_abc-123',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Pickup assigned')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Pickup assigned'));
    await waitFor(() => {
      expect(screen.getByText('Cash Pickup Detail')).toBeTruthy();
    });
  });

  it('keeps notification and shows stale message for unmappable destination', async () => {
    mockList.mockResolvedValue({
      notifications: [row({ read: true, readAt: '2026-08-14T10:30:00.000Z' })],
      nextPageToken: null,
    });
    mockResolve.mockResolvedValue({
      ok: false,
      message: BA_NOTIFICATION_STALE_DESTINATION_MESSAGE,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash / Float pending review')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Cash / Float pending review'));
    await waitFor(() => {
      expect(
        screen.getByText(BA_NOTIFICATION_STALE_DESTINATION_MESSAGE)
      ).toBeTruthy();
    });
    expect(screen.getByText('Cash / Float pending review')).toBeTruthy();
    expect(screen.queryByText('Cash Float Detail')).toBeNull();
  });

  it('does not treat mark-read failure as success and offers Retry', async () => {
    mockList.mockResolvedValue({
      notifications: [row()],
      nextPageToken: null,
    });
    mockMarkRead.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Could not mark this notification as read.',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash / Float pending review')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Cash / Float pending review'));
    await waitFor(() => {
      expect(
        screen.getByText(/Could not mark this notification as read/i)
      ).toBeTruthy();
    });
    expect(mockResolve).not.toHaveBeenCalled();
    expect(screen.queryByText('Cash Float Detail')).toBeNull();

    mockMarkRead.mockResolvedValue({
      id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
      read: true,
      readAt: '2026-08-14T11:00:00.000Z',
    });
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));
    await waitFor(() => {
      expect(mockMarkRead).toHaveBeenCalledTimes(2);
    });
    expect(mockResolve).not.toHaveBeenCalled();
  });

  it('ignores duplicate taps while open is in flight', async () => {
    let resolveMark: (value: unknown) => void = () => undefined;
    mockMarkRead.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMark = resolve;
        })
    );
    mockList.mockResolvedValue({
      notifications: [row()],
      nextPageToken: null,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Cash / Float pending review')).toBeTruthy();
    });
    const title = screen.getByText('Cash / Float pending review');
    fireEvent.click(title);
    fireEvent.click(title);
    expect(mockMarkRead).toHaveBeenCalledTimes(1);
    resolveMark({
      id: 'notif_ba_ocf_TB-CFR-000001_TB-BAD-000001',
      read: true,
      readAt: '2026-08-14T11:00:00.000Z',
    });
    await waitFor(() => {
      expect(screen.getByText('Cash Float Detail')).toBeTruthy();
    });
  });

  it('drops stale list responses after session switch', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockList.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    const { rerender } = render(
      <MemoryRouter initialEntries={['/business-owner/communication/notifications']}>
        <Routes>
          <Route
            path="/business-owner/communication/notifications"
            element={<BusinessAdminNotificationsPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'ba-2',
      businessAdminId: 'TB-BAD-000002',
    };
    mockList.mockResolvedValue({
      notifications: [
        row({
          id: 'notif_ba_ocf_TB-CFR-000099_TB-BAD-000002',
          title: 'Session two row',
        }),
      ],
      nextPageToken: null,
    });
    rerender(
      <MemoryRouter initialEntries={['/business-owner/communication/notifications']}>
        <Routes>
          <Route
            path="/business-owner/communication/notifications"
            element={<BusinessAdminNotificationsPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Session two row')).toBeTruthy();
    });

    resolveFirst({
      notifications: [row({ title: 'Stale session one row' })],
      nextPageToken: null,
    });
    await waitFor(() => {
      expect(screen.queryByText('Stale session one row')).toBeNull();
      expect(screen.getByText('Session two row')).toBeTruthy();
    });
  });
});
