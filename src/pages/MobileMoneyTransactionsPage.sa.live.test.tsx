/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockGetMM = vi.fn();
const mockGetKPIs = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getMobileMoneyTransactions: (...args: unknown[]) => mockGetMM(...args),
    getMobileMoneyKPIs: (...args: unknown[]) => mockGetKPIs(...args),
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

import { MobileMoneyTransactionsPage } from './MobileMoneyTransactionsPage';

function renderPage(path = '/super-admin/mobile-money-transactions') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <MobileMoneyTransactionsPage />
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
  mockGetMM.mockResolvedValue({ items: [] });
  mockGetKPIs.mockResolvedValue({
    todayCount: 0,
    weekToDateCount: 0,
    monthToDateCount: 0,
    yearToDateCount: 0,
  });
});

describe('MobileMoneyTransactionsPage live Firebase Super Admin', () => {
  it('shows a full-width unavailable state without mock rows or KPIs', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Mobile Money Transactions unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetMM).not.toHaveBeenCalled();
    expect(mockGetKPIs).not.toHaveBeenCalled();
    expect(
      screen.getByRole('link', { name: /Agent-Reported Walk-In Activity/i })
    ).toBeTruthy();
    expect(
      screen
        .getByRole('heading', {
          name: /Mobile Money Transactions unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('keeps a deep-linked reference on the same unavailable Super Admin view', async () => {
    renderPage('/super-admin/mobile-money-transactions/TB-MM-0001');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Mobile Money Transactions unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetMM).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-MM-0001')).toBeNull();
  });

  it('preserves demo Super Admin Mobile Money', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetMM).toHaveBeenCalled();
    });
    expect(
      screen.queryByRole('heading', {
        name: /Mobile Money Transactions unavailable/i,
      })
    ).toBeNull();
  });
});
