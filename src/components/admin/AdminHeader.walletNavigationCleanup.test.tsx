/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/mockAdminService', () => ({
  adminService: {
    getBusinessProfile: vi.fn(async () => ({
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      ownerName: 'Demo Owner',
    })),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../../services/businessOwnerBusinessProfileService', () => ({
  getBusinessOwnerBusinessProfile: vi.fn(async () => ({
    profile: {
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
      ownerName: 'Live Owner',
      logoUrl: null,
    },
  })),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    uid: 'sa-uid-1',
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Admin',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout: vi.fn(),
  }),
}));

import { AdminHeader } from './AdminHeader';

afterEach(() => {
  cleanup();
});

function renderHeader() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/dashboard']}>
      <AdminHeader
        pageTitle="Dashboard"
        onToggleMobileSidebar={() => undefined}
        notifications={[]}
        onMarkNotificationRead={() => undefined}
        onMarkAllNotificationsRead={() => undefined}
        liveSaNotifications
        serverUnreadCount={0}
      />
    </MemoryRouter>
  );
}

describe('AdminHeader live Super Admin search cleanup', () => {
  it('does not surface deferred Wallet Funding or Customer Withdrawals in live search', () => {
    authState.currentUser = {
      uid: 'sa-uid-1',
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
    };
    renderHeader();

    const input = screen.getByLabelText('Search operations');
    fireEvent.change(input, { target: { value: 'Wallet' } });
    fireEvent.focus(input);

    expect(screen.queryByText('Wallet Funding')).toBeNull();
    expect(screen.queryByText('Wallet Funding (Unavailable)')).toBeNull();
    expect(screen.getByText('Customer Wallets')).toBeTruthy();
    expect(screen.getByText('Wallet Ledger')).toBeTruthy();

    fireEvent.change(input, { target: { value: 'Withdraw' } });
    expect(screen.queryByText('Customer Withdrawals')).toBeNull();
    expect(screen.queryByText('Customer Withdrawals (Unavailable)')).toBeNull();
  });

  it('keeps demo Super Admin search results for deferred modules', () => {
    authState.currentUser = {
      uid: 'demo-sa',
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
    };
    renderHeader();

    const input = screen.getByLabelText('Search operations');
    fireEvent.change(input, { target: { value: 'Wallet Funding' } });
    fireEvent.focus(input);
    expect(screen.getByText('Wallet Funding')).toBeTruthy();
  });
});
