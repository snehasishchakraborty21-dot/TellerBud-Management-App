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

import { LedgerEntryDetailPage } from './LedgerEntryDetailPage';
import {
  getMockAuthoritativeLedgerById,
  listMockAuthoritativeLedger,
} from '../data/mockWalletLedgerData';

const SAMPLE_ID = 'TB-LED-BWL-1007-08';

function renderDetail(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/wallets/ledger/:ledgerEntryId"
          element={<LedgerEntryDetailPage />}
        />
        <Route
          path="/super-admin/wallet-ledger/:ledgerEntryId"
          element={<LedgerEntryDetailPage />}
        />
        <Route
          path="/wallet-ledger/:ledgerEntryId"
          element={<LedgerEntryDetailPage />}
        />
        <Route
          path="/business-owner/wallets/ledger/:ledgerEntryId"
          element={<LedgerEntryDetailPage />}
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

describe('LedgerEntryDetailPage live Firebase', () => {
  it('shows unavailable for live Super Admin without mock amounts or export', async () => {
    renderDetail(`/super-admin/wallets/ledger/${SAMPLE_ID}`);
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Wallet ledger detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
    expect(screen.queryByText(/164,?350/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export PDF/i })).toBeNull();
    expect(
      screen.queryByRole('link', { name: /Open related reconciliation/i })
    ).toBeNull();
    expect(
      getMockAuthoritativeLedgerById(SAMPLE_ID, authState.currentUser)
    ).toBeUndefined();
    expect(
      screen.getAllByText(/getAdminBusinessWalletSummary/i).length
    ).toBeGreaterThan(0);
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('blocks live Owner and Business Admin the same way', async () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      cleanup();
      authState.currentUser = {
        role,
        authSource: 'firebase',
        fullName: 'Live User',
      };
      renderDetail(`/business-owner/wallets/ledger/${SAMPLE_ID}`);
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Wallet ledger detail unavailable/i,
          })
        ).toBeTruthy();
      });
      expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
      expect(
        getMockAuthoritativeLedgerById(SAMPLE_ID, authState.currentUser)
      ).toBeUndefined();
    }
  });

  it('blocks SA alias deep links', async () => {
    for (const path of [
      `/wallet-ledger/${SAMPLE_ID}`,
      `/super-admin/wallet-ledger/${SAMPLE_ID}`,
    ]) {
      cleanup();
      renderDetail(path);
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Wallet ledger detail unavailable/i,
          })
        ).toBeTruthy();
      });
    }
  });

  it('switches from demo to Firebase and clears an open demo ledger entry', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
    };
    const { rerender } = render(
      <MemoryRouter
        initialEntries={[`/super-admin/wallets/ledger/${SAMPLE_ID}`]}
      >
        <Routes>
          <Route
            path="/super-admin/wallets/ledger/:ledgerEntryId"
            element={<LedgerEntryDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(SAMPLE_ID)).toBeTruthy();
    });
    expect(
      screen.getAllByText(/Lusaka Central Express Agency/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('button', { name: /Export PDF/i })
    ).toBeTruthy();

    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
    };
    rerender(
      <MemoryRouter
        initialEntries={[`/super-admin/wallets/ledger/${SAMPLE_ID}`]}
      >
        <Routes>
          <Route
            path="/super-admin/wallets/ledger/:ledgerEntryId"
            element={<LedgerEntryDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Wallet ledger detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Lusaka Central Express Agency/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export PDF/i })).toBeNull();
  });

  it('preserves demo Super Admin ledger detail without inventing unknown ids', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
    };
    renderDetail(`/super-admin/wallets/ledger/${SAMPLE_ID}`);
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Wallet ledger detail unavailable/i,
        })
      ).toBeNull();
    });
    expect(
      screen.getAllByText(/Lusaka Central Express Agency/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Lusaka Central Express Agency/i)[0].closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-7xl')).toBeNull();
    expect(listMockAuthoritativeLedger(authState.currentUser).length).toBeGreaterThan(
      0
    );

    cleanup();
    renderDetail('/super-admin/wallets/ledger/TB-LED-DOES-NOT-EXIST');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Ledger Entry Not Found/i })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/164,?350/)).toBeNull();
  });
});
