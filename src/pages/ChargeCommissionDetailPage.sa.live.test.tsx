/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

const mockGet = vi.fn();

vi.mock('../services/adminChargesService', () => ({
  getAdminCharge: (...args: unknown[]) => mockGet(...args),
}));

import { ChargeCommissionDetailPage } from './ChargeCommissionDetailPage';
import { BusinessChargesRevenueDetailPage } from './BusinessChargesRevenueDetailPage';
import { AgentRevenueDetailPage } from './AgentRevenueDetailPage';

function renderChargeDetail(
  path = '/super-admin/transactions/commissions/CHG-001'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/transactions/commissions/:recordId"
          element={<ChargeCommissionDetailPage />}
        />
        <Route
          path="/super-admin/transactions/commissions/business/:businessId"
          element={<BusinessChargesRevenueDetailPage />}
        />
        <Route
          path="/super-admin/transactions/commissions/agents/:agentId"
          element={<AgentRevenueDetailPage />}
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
  mockGet.mockRejectedValue({
    kind: 'not_found',
    message: 'Charge was not found.',
  });
});

describe('Charges deep links live Firebase Super Admin', () => {
  it('loads live charge detail by id without substituting a mock record', async () => {
    renderChargeDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Charge unavailable' })
      ).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalledWith('CHG-001');
    expect(screen.getByText('chargeId: CHG-001')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Print/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Wallet ledger/i)).toBeNull();
    expect(screen.queryByText(/CHG-001.*ZMW/i)).toBeNull();
  });

  it('blocks business charges revenue deep link KPIs and export', async () => {
    renderChargeDetail(
      '/super-admin/transactions/commissions/business/BIZ-LUS-001?date=2026-10-05'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business charges & revenue unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Download/i })).toBeNull();
    expect(screen.queryByText(/ZMW /)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', {
          name: /Business charges & revenue unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('blocks agent revenue deep link KPIs and export', async () => {
    renderChargeDetail(
      '/super-admin/transactions/commissions/agents/TB-AGT-000001'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Agent revenue detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Revenue Generated/i)).toBeNull();
    expect(screen.queryByText(/ZMW /)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', {
          name: /Agent revenue detail unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('preserves demo charge detail for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderChargeDetail();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeNull();
    });
    expect(
      document.getElementById('charge-detail-page')?.className ||
        document.getElementById('detail-not-found')?.className
    ).toMatch(/\bw-full\b/);
  });
});
