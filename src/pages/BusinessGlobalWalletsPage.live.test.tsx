/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Admin',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessGlobalWalletsPage } from './BusinessGlobalWalletsPage';
import { BusinessGlobalWalletDetailPage } from './BusinessGlobalWalletDetailPage';
import { listMockBusinessGlobalWallets } from '../data/mockBusinessWalletData';

function renderList(path = '/super-admin/wallets/business-agent') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BusinessGlobalWalletsPage />
    </MemoryRouter>
  );
}

function renderDetail(
  path = '/super-admin/wallets/business-agent/TB-BWL-000002?tab=ledger'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/wallets/business-agent/:walletId"
          element={<BusinessGlobalWalletDetailPage />}
        />
        <Route
          path="/business-global-wallets/:walletId"
          element={<BusinessGlobalWalletDetailPage />}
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
    fullName: 'Live Admin',
  };
});

describe('BusinessGlobalWalletsPage live Firebase', () => {
  it('shows unavailable without mock KPIs, exports, or seeded directory rows', async () => {
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Global Wallets unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(listMockBusinessGlobalWallets(authState.currentUser)).toEqual([]);
    expect(screen.getAllByText(/Shared Wallet Summary/i).length).toBeGreaterThan(
      0
    );
    expect(
      screen
        .getByRole('heading', {
          name: /Business Global Wallets unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('blocks Owner and Business Admin live sessions on SA directory', async () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      cleanup();
      authState.currentUser = {
        role,
        authSource: 'firebase',
        fullName: 'Live User',
      };
      renderList();
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Business Global Wallets unavailable/i,
          })
        ).toBeTruthy();
      });
    }
  });

  it('switches from demo to Firebase and hides mock directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
    };
    const { rerender } = render(
      <MemoryRouter initialEntries={['/super-admin/wallets/business-agent']}>
        <BusinessGlobalWalletsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Business Global Wallets unavailable/i,
        })
      ).toBeNull();
    });
    expect(screen.getByText(/Lusaka Central Express Agency/i)).toBeTruthy();

    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
    };
    rerender(
      <MemoryRouter initialEntries={['/super-admin/wallets/business-agent']}>
        <BusinessGlobalWalletsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Global Wallets unavailable/i,
        })
      ).toBeTruthy();
    });
  });

  it('preserves demo Super Admin directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
    };
    renderList();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Business Global Wallets unavailable/i,
        })
      ).toBeNull();
    });
    expect(screen.getByText(/Lusaka Central Express Agency/i)).toBeTruthy();
  });
});

describe('BusinessGlobalWalletDetailPage live Firebase', () => {
  it('shows unavailable for deep link and nested tab without substituting mock wallet', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Global Wallet detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Posted Ledger Balance/i)).toBeNull();
    expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
    expect(screen.queryByRole('tab', { name: /Ledger/i })).toBeNull();
  });

  it('blocks alias route deep links the same way', async () => {
    renderDetail('/business-global-wallets/TB-BWL-000002');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business Global Wallet detail unavailable/i,
        })
      ).toBeTruthy();
    });
  });
});
