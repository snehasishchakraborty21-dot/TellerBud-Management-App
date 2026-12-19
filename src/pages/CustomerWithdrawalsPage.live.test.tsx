/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetWithdrawals = vi.fn();
const mockGetByRef = vi.fn();
const mockGetWalletPos = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getCustomerWithdrawals: (...args: unknown[]) => mockGetWithdrawals(...args),
    getCustomerWithdrawalByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
    getWithdrawalWalletPosition: (...args: unknown[]) =>
      mockGetWalletPos(...args),
    updateWithdrawalStatus: vi.fn(),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { CustomerWithdrawalsPage } from './CustomerWithdrawalsPage';
import { CustomerWithdrawalDetailPage } from './CustomerWithdrawalDetailPage';

function renderList(path = '/super-admin/wallets/customer-withdrawals') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <CustomerWithdrawalsPage />
    </MemoryRouter>
  );
}

function renderDetail(
  path = '/super-admin/wallets/customer-withdrawals/TB-WDL-008812'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/wallets/customer-withdrawals/:reference"
          element={<CustomerWithdrawalDetailPage />}
        />
        <Route
          path="/super-admin/wallets/customer-withdrawals"
          element={<div>Withdrawals list</div>}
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
    role: 'super_admin',
    authSource: 'firebase',
  };
  mockGetWithdrawals.mockResolvedValue({
    items: [
      {
        reference: 'TB-WDL-008812',
        status: 'Pending Review',
        amount: 7200,
        customerName: 'Demo Customer',
        network: 'MTN Mobile Money',
        requestedAt: '2026-08-31T10:51:00+02:00',
      },
    ],
    total: 1,
    summary: { pendingReview: 1 },
  });
  mockGetByRef.mockResolvedValue({
    reference: 'TB-WDL-008812',
    status: 'Pending Review',
    amount: 7200,
    customerName: 'Demo Customer',
    history: [],
  });
  mockGetWalletPos.mockResolvedValue({
    postedLedgerBalance: 10000,
    availableBalance: 2800,
  });
});

describe('CustomerWithdrawalsPage live Firebase', () => {
  it('shows unavailable for Super Admin without mock KPIs or export', async () => {
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Customer Withdrawals unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetWithdrawals).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(document.getElementById('btn-export-withdrawals')).toBeNull();
    expect(screen.queryByText(/7200|ZMW 7/)).toBeNull();
    expect(
      screen.getByRole('link', { name: /Credit Customer Wallet/i })
    ).toBeTruthy();
    expect(screen.getByText(/not a withdrawal payout/i)).toBeTruthy();
    expect(
      screen
        .getByRole('heading', { name: /Customer Withdrawals unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('blocks Owner and Business Admin live sessions the same way', async () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      cleanup();
      authState.currentUser = { role, authSource: 'firebase' };
      renderList();
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Customer Withdrawals unavailable/i,
          })
        ).toBeTruthy();
      });
      expect(mockGetWithdrawals).not.toHaveBeenCalled();
    }
  });

  it('preserves demo Super Admin list with export path available', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderList();
    await waitFor(() => {
      expect(mockGetWithdrawals).toHaveBeenCalled();
    });
    expect(
      screen.queryByRole('heading', {
        name: /Customer Withdrawals unavailable/i,
      })
    ).toBeNull();
    expect(document.getElementById('btn-export-withdrawals')).toBeTruthy();
    expect(
      document.getElementById('btn-export-withdrawals')?.closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-7xl')).toBeNull();
  });
});

describe('CustomerWithdrawalDetailPage live Firebase', () => {
  it('shows unavailable deep link without substituting mock detail', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Customer withdrawal detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockGetWalletPos).not.toHaveBeenCalled();
    expect(screen.queryByText(/Demo Customer/i)).toBeNull();
    expect(screen.queryByText(/Approve/i)).toBeNull();
    expect(screen.getByText(/not payout/i)).toBeTruthy();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('preserves demo Super Admin detail', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderDetail();
    await waitFor(() => {
      expect(mockGetByRef).toHaveBeenCalled();
    });
    expect(
      screen.queryByRole('heading', {
        name: /Customer withdrawal detail unavailable/i,
      })
    ).toBeNull();
  });
});
