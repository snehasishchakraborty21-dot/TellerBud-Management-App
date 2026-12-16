/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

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

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Super Admin',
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

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/super-admin" element={<AdminLayout />}>
          <Route path="walk-in-transactions" element={<div>Walk-In list</div>} />
          <Route
            path="walk-in-transactions/:reference"
            element={<div>Walk-In detail</div>}
          />
          <Route
            path="mobile-money-transactions"
            element={<div>Mobile Money list</div>}
          />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminLayout live Walk-In titles', () => {
  it('labels the live Super Admin Walk-In list as Agent-Reported Walk-In Activity', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Super Admin',
    };
    renderAt('/super-admin/walk-in-transactions');
    await waitFor(() => {
      expect(screen.getByText('Walk-In list')).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Agent-Reported Walk-In Activity' })
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Mobile Money Transactions' })).toBeNull();
    expect(document.title).toBe('Agent-Reported Walk-In Activity | TellerBud');
  });

  it('labels the live Super Admin Walk-In detail as Walk-In Activity Detail', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Super Admin',
    };
    renderAt('/super-admin/walk-in-transactions/TB-WLK-260901');
    await waitFor(() => {
      expect(screen.getByText('Walk-In detail')).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Walk-In Activity Detail' })
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: 'Mobile Money Transaction Details' })
    ).toBeNull();
    expect(document.title).toBe('Walk-In Activity Detail | TellerBud');
  });

  it('keeps the prototype Mobile Money title for a local Super Admin session', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Super Admin',
    };
    renderAt('/super-admin/walk-in-transactions');
    await waitFor(() => {
      expect(screen.getByText('Walk-In list')).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Mobile Money Transactions' })
    ).toBeTruthy();
  });
});
