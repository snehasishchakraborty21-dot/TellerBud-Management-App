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

import { ApiLedgerReconciliationPage } from './ApiLedgerReconciliationPage';
import { ApiLedgerReconciliationDetailPage } from './ApiLedgerReconciliationDetailPage';
import { listMockReconciliationRecords } from '../data/mockReconciliationData';

function renderList(path = '/super-admin/wallets/reconciliation') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ApiLedgerReconciliationPage />
    </MemoryRouter>
  );
}

function renderDetail(
  path = '/super-admin/wallets/reconciliation/TB-REC-1041-02'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/wallets/reconciliation/:reconciliationId"
          element={<ApiLedgerReconciliationDetailPage />}
        />
        <Route
          path="/super-admin/api-ledger-reconciliation/:reconciliationId"
          element={<ApiLedgerReconciliationDetailPage />}
        />
        <Route
          path="/api-ledger-reconciliation/:reconciliationId"
          element={<ApiLedgerReconciliationDetailPage />}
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

describe('ApiLedgerReconciliationPage live Firebase', () => {
  it('shows unavailable without mock KPIs, rows, tabs counts, or export', async () => {
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /API & Ledger Reconciliation unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Mutale Mwape/i)).toBeNull();
    expect(screen.queryByText(/Reconciled Today/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(listMockReconciliationRecords(authState.currentUser)).toEqual([]);
    expect(
      screen
        .getByRole('heading', {
          name: /API & Ledger Reconciliation unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('blocks Owner and Business Admin live sessions', async () => {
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
            name: /API & Ledger Reconciliation unavailable/i,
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
      <MemoryRouter initialEntries={['/super-admin/wallets/reconciliation']}>
        <ApiLedgerReconciliationPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /API & Ledger Reconciliation unavailable/i,
        })
      ).toBeNull();
    });
    expect(screen.getByText(/Mutale Mwape/i)).toBeTruthy();

    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
    };
    rerender(
      <MemoryRouter initialEntries={['/super-admin/wallets/reconciliation']}>
        <ApiLedgerReconciliationPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /API & Ledger Reconciliation unavailable/i,
        })
      ).toBeTruthy();
    });
  });

  it('preserves demo Super Admin reconciliation directory', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
    };
    renderList();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /API & Ledger Reconciliation unavailable/i,
        })
      ).toBeNull();
    });
    expect(screen.getByText(/Mutale Mwape/i)).toBeTruthy();
  });
});

describe('ApiLedgerReconciliationDetailPage live Firebase', () => {
  it('shows unavailable for deep link without substituting mock detail', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Reconciliation detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Mutale Mwape/i)).toBeNull();
    expect(screen.queryByText(/2200/)).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Refresh Provider/i })
    ).toBeNull();
  });

  it('blocks alias routes the same way', async () => {
    for (const path of [
      '/api-ledger-reconciliation/TB-REC-1041-02',
      '/super-admin/api-ledger-reconciliation/TB-REC-1041-02',
    ]) {
      cleanup();
      renderDetail(path);
      await waitFor(() => {
        expect(
          screen.getByRole('heading', {
            name: /Reconciliation detail unavailable/i,
          })
        ).toBeTruthy();
      });
    }
  });
});
