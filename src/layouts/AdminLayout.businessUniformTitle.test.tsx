/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { BusinessOwnerDateProvider } from '../context/BusinessOwnerDateContext';

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getNotifications: vi.fn(async () => []),
    markNotificationAsRead: vi.fn(),
    markAllNotificationsAsRead: vi.fn(),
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
  listBusinessAdminNotifications: vi.fn(async () => ({
    notifications: [],
    nextPageToken: null,
  })),
  markBusinessAdminNotificationRead: vi.fn(),
}));

vi.mock('../services/businessOwnerNotificationsService', () => ({
  listBusinessOwnerNotificationsPage: vi.fn(async () => ({
    notifications: [],
    nextPageToken: null,
  })),
  getBusinessOwnerUnreadNotificationCount: vi.fn(async () => ({
    unreadCount: 0,
  })),
  setBusinessOwnerNotificationRead: vi.fn(),
  markAllBusinessOwnerNotificationsRead: vi.fn(),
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

vi.mock('../services/superAdminNotificationsService', () => ({
  getSuperAdminUnreadNotificationCount: vi.fn(async () => ({ unreadCount: 0 })),
  markSuperAdminNotificationRead: vi.fn(),
  listSuperAdminNotifications: vi.fn(),
  getSuperAdminNotification: vi.fn(),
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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderOwnerPortal(path: string) {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    uid: 'owner-a',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Owner',
  };
  return render(
    <BusinessOwnerDateProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/business-owner" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>Owner dashboard body</div>} />
            <Route
              path="people/business-profile"
              element={<div>Owner profile body</div>}
            />
            <Route
              path="business-profile"
              element={<div>Owner profile alias body</div>}
            />
            <Route
              path="people/business-profile/edit"
              element={<div>Owner edit body</div>}
            />
            <Route
              path="business-profile/edit"
              element={<div>Owner edit alias body</div>}
            />
            <Route
              path="attendance-end-of-day/end-of-day/:reference"
              element={<h1>Agent attendance shift</h1>}
            />
            <Route
              path="people/attendance/end-of-day/:reference"
              element={<h1>Agent attendance shift</h1>}
            />
            <Route
              path="attendance-end-of-day/declarations/:shiftId"
              element={<p>Owner declaration body</p>}
            />
            <Route
              path="people/attendance/declarations/:shiftId"
              element={<p>Owner declaration alias body</p>}
            />
            <Route
              path="transactions/commissions"
              element={<h1>Charges & Revenue unavailable</h1>}
            />
            <Route
              path="mobile-money-transactions"
              element={<h1>Mobile Money Transactions unavailable</h1>}
            />
            <Route
              path="wallets/global-wallet"
              element={<h1>Global Wallet unavailable</h1>}
            />
            <Route
              path="wallets/ledger"
              element={<h1>Wallet Ledger unavailable</h1>}
            />
            <Route
              path="communication/notifications"
              element={<p>Owner notifications body</p>}
            />
            <Route
              path="communication/chat-report"
              element={<p>Owner conversations body</p>}
            />
            <Route
              path="communication/chat-report/:chatReference"
              element={<p>Owner transcript body</p>}
            />
            <Route
              path="organization/devices"
              element={<p>Owner devices body</p>}
            />
            <Route
              path="organization/devices/:deviceId"
              element={<p>Owner device detail body</p>}
            />
            <Route
              path="organization/balance-adjustments"
              element={<h1>Balance Adjustments unavailable</h1>}
            />
            <Route
              path="operations/cash-float-requests/:reference"
              element={<p>Owner cash-float detail body</p>}
            />
            <Route
              path="cash-float-requests/:reference"
              element={<p>Owner cash-float alias body</p>}
            />
            <Route
              path="operations/agent-to-agent-liquidity/:reference"
              element={<p>Owner liquidity detail body</p>}
            />
            <Route
              path="agent-to-agent-liquidity/:reference"
              element={<p>Owner liquidity alias body</p>}
            />
            <Route
              path="walk-in-transactions/:reference"
              element={<p>Owner walk-in detail body</p>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </BusinessOwnerDateProvider>
  );
}

function renderAdminPortal(path: string) {
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    uid: 'ba-a',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    fullName: 'Live Admin',
  };
  return render(
    <BusinessOwnerDateProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/business-owner" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>BA dashboard body</div>} />
            <Route
              path="people/business-profile"
              element={<div>BA profile body</div>}
            />
            <Route
              path="people/business-profile/edit"
              element={<h1>Business Profile edit unavailable</h1>}
            />
            <Route
              path="attendance-end-of-day/declarations/:shiftId"
              element={<p>BA declaration body</p>}
            />
            <Route
              path="people/attendance/declarations/:shiftId"
              element={<p>BA declaration alias body</p>}
            />
            <Route
              path="transactions/commissions"
              element={<h1>Charges & Revenue unavailable</h1>}
            />
            <Route
              path="communication/notifications"
              element={<p>BA notifications body</p>}
            />
            <Route
              path="communication/chat-report"
              element={<h1>Chat Report unavailable</h1>}
            />
            <Route
              path="organization/devices"
              element={<p>BA devices body</p>}
            />
            <Route
              path="organization/devices/:deviceId"
              element={<p>BA device detail body</p>}
            />
            <Route
              path="organization/balance-adjustments"
              element={<h1>Balance Adjustments unavailable</h1>}
            />
            <Route
              path="operations/cash-float-requests/:reference"
              element={<p>BA cash-float detail body</p>}
            />
            <Route
              path="cash-float-requests/:reference"
              element={<p>BA cash-float alias body</p>}
            />
            <Route
              path="operations/agent-to-agent-liquidity/:reference"
              element={<p>BA liquidity detail body</p>}
            />
            <Route
              path="agent-to-agent-liquidity/:reference"
              element={<p>BA liquidity alias body</p>}
            />
            <Route
              path="walk-in-transactions/:reference"
              element={<p>BA walk-in detail body</p>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </BusinessOwnerDateProvider>
  );
}

function expectSingleHeaderTitle(title: string) {
  const titles = screen.getAllByRole('heading', { name: title, level: 1 });
  expect(titles).toHaveLength(1);
  expect(titles[0].className).toContain('text-[22px]');
}

describe('AdminLayout Business Owner / Business Admin uniform titles', () => {
  it('shows Owner dashboard, profile, and edit titles once on both aliases', async () => {
    renderOwnerPortal('/business-owner/dashboard');
    await waitFor(() => {
      expect(screen.getByText('Owner dashboard body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Dashboard');

    cleanup();
    renderOwnerPortal('/business-owner/people/business-profile');
    await waitFor(() => {
      expect(screen.getByText('Owner profile body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Business Profile');

    cleanup();
    renderOwnerPortal('/business-owner/business-profile');
    await waitFor(() => {
      expect(screen.getByText('Owner profile alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Business Profile');

    cleanup();
    renderOwnerPortal('/business-owner/people/business-profile/edit');
    await waitFor(() => {
      expect(screen.getByText('Owner edit body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Edit Business Profile');

    cleanup();
    renderOwnerPortal('/business-owner/business-profile/edit');
    await waitFor(() => {
      expect(screen.getByText('Owner edit alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Edit Business Profile');
  });

  it('keeps Owner End-of-Day and declaration aliases on the shared header titles', async () => {
    renderOwnerPortal(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'End-of-Day Details' })
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Agent attendance shift' })
    ).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { name: 'End-of-Day Details' })
    ).toHaveLength(1);

    cleanup();
    renderOwnerPortal(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'End-of-Day Details' })
      ).toBeTruthy();
    });

    cleanup();
    renderOwnerPortal(
      '/business-owner/attendance-end-of-day/declarations/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByText('Owner declaration body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash declaration');
    expect(document.title).toBe('Cash declaration | TellerBud');

    cleanup();
    renderOwnerPortal(
      '/business-owner/people/attendance/declarations/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByText('Owner declaration alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash declaration');
  });

  it('shows Business Admin dashboard, profile, edit, and declaration titles once', async () => {
    renderAdminPortal('/business-owner/dashboard');
    await waitFor(() => {
      expect(screen.getByText('BA dashboard body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Dashboard');

    cleanup();
    renderAdminPortal('/business-owner/people/business-profile');
    await waitFor(() => {
      expect(screen.getByText('BA profile body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Business Profile');

    cleanup();
    renderAdminPortal('/business-owner/people/business-profile/edit');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: 'Business Profile edit unavailable',
        })
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Edit Business Profile' })
    ).toBeTruthy();

    cleanup();
    renderAdminPortal(
      '/business-owner/attendance-end-of-day/declarations/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByText('BA declaration body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash declaration');

    cleanup();
    renderAdminPortal(
      '/business-owner/people/attendance/declarations/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByText('BA declaration alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash declaration');
  });

  it('keeps Super Admin Dashboard and Credit Customer Wallet titles unchanged', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-1',
      businessId: '',
      businessName: '',
      fullName: 'Live Super Admin',
    };
    render(
      <MemoryRouter initialEntries={['/super-admin/dashboard']}>
        <Routes>
          <Route path="/super-admin" element={<AdminLayout />}>
            <Route path="dashboard" element={<div>SA dashboard body</div>} />
            <Route
              path="wallets/credit-customer-wallet"
              element={<div>Credit body</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('SA dashboard body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Dashboard');

    cleanup();
    render(
      <MemoryRouter
        initialEntries={['/super-admin/wallets/credit-customer-wallet']}
      >
        <Routes>
          <Route path="/super-admin" element={<AdminLayout />}>
            <Route
              path="wallets/credit-customer-wallet"
              element={<div>Credit body</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('Credit body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Credit Customer Wallet');
  });

  it('shows one Management header title for live Owner batch-2 routes', async () => {
    renderOwnerPortal('/business-owner/transactions/commissions');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Charges & Revenue unavailable' })
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Charges & Revenue' })
    ).toBeTruthy();

    cleanup();
    renderOwnerPortal('/business-owner/communication/notifications');
    await waitFor(() => {
      expect(screen.getByText('Owner notifications body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Notifications');

    cleanup();
    renderOwnerPortal('/business-owner/communication/chat-report');
    await waitFor(() => {
      expect(screen.getByText('Owner conversations body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash Pickup Conversations');

    cleanup();
    renderOwnerPortal(
      '/business-owner/communication/chat-report/TB-CPR-000001'
    );
    await waitFor(() => {
      expect(screen.getByText('Owner transcript body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash Pickup Conversation');

    cleanup();
    renderOwnerPortal('/business-owner/organization/devices');
    await waitFor(() => {
      expect(screen.getByText('Owner devices body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Device Management');

    cleanup();
    renderOwnerPortal('/business-owner/organization/devices/TB-DEV-000001');
    await waitFor(() => {
      expect(screen.getByText('Owner device detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Device Details');
  });

  it('shows one Management header title for live Business Admin batch-2 routes', async () => {
    renderAdminPortal('/business-owner/communication/notifications');
    await waitFor(() => {
      expect(screen.getByText('BA notifications body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Notifications');

    cleanup();
    renderAdminPortal('/business-owner/organization/devices');
    await waitFor(() => {
      expect(screen.getByText('BA devices body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Device Management');

    cleanup();
    renderAdminPortal('/business-owner/organization/devices/TB-DEV-000001');
    await waitFor(() => {
      expect(screen.getByText('BA device detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Device Details');

    cleanup();
    renderAdminPortal('/business-owner/communication/chat-report');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Chat Report unavailable' })
      ).toBeTruthy();
    });
    expect(screen.getByRole('heading', { name: 'Chat Report' })).toBeTruthy();

    cleanup();
    renderAdminPortal('/business-owner/organization/balance-adjustments');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Balance Adjustments unavailable' })
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Balance Adjustments' })
    ).toBeTruthy();
  });

  it('shows one Management header title for live Owner batch-3 detail routes', async () => {
    renderOwnerPortal(
      '/business-owner/operations/cash-float-requests/TB-CFR-000001'
    );
    await waitFor(() => {
      expect(screen.getByText('Owner cash-float detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash / Float Request Details');

    cleanup();
    renderOwnerPortal('/business-owner/cash-float-requests/TB-CFR-000001');
    await waitFor(() => {
      expect(screen.getByText('Owner cash-float alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash / Float Request Details');

    cleanup();
    renderOwnerPortal(
      '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000001'
    );
    await waitFor(() => {
      expect(screen.getByText('Owner liquidity detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Agent-to-Agent Liquidity Details');

    cleanup();
    renderOwnerPortal('/business-owner/agent-to-agent-liquidity/TB-ATL-000001');
    await waitFor(() => {
      expect(screen.getByText('Owner liquidity alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Agent-to-Agent Liquidity Details');

    cleanup();
    renderOwnerPortal('/business-owner/walk-in-transactions/TB-WLK-000001');
    await waitFor(() => {
      expect(screen.getByText('Owner walk-in detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Walk-In Activity Detail');
  });

  it('shows one Management header title for live Business Admin batch-3 detail routes', async () => {
    renderAdminPortal(
      '/business-owner/operations/cash-float-requests/TB-CFR-000001'
    );
    await waitFor(() => {
      expect(screen.getByText('BA cash-float detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash / Float Request Details');

    cleanup();
    renderAdminPortal('/business-owner/cash-float-requests/TB-CFR-000001');
    await waitFor(() => {
      expect(screen.getByText('BA cash-float alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Cash / Float Request Details');

    cleanup();
    renderAdminPortal(
      '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000001'
    );
    await waitFor(() => {
      expect(screen.getByText('BA liquidity detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Agent-to-Agent Liquidity Details');

    cleanup();
    renderAdminPortal('/business-owner/agent-to-agent-liquidity/TB-ATL-000001');
    await waitFor(() => {
      expect(screen.getByText('BA liquidity alias body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Agent-to-Agent Liquidity Details');

    cleanup();
    renderAdminPortal('/business-owner/walk-in-transactions/TB-WLK-000001');
    await waitFor(() => {
      expect(screen.getByText('BA walk-in detail body')).toBeTruthy();
    });
    expectSingleHeaderTitle('Walk-In Activity Detail');
  });
});
