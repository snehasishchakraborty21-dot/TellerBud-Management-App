/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-1',
  },
}));

const readsEnabled = vi.hoisted(() => ({ current: false }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../config/liveAdminChargesReads', () => ({
  areLiveAdminChargesReadsEnabled: () => readsEnabled.current,
  LIVE_ADMIN_CHARGES_READS_DEPLOYED: false,
}));

const mockList = vi.fn();
const mockGet = vi.fn();

vi.mock('../services/adminChargesService', () => ({
  listAdminCharges: (...args: unknown[]) => mockList(...args),
  getAdminCharge: (...args: unknown[]) => mockGet(...args),
}));

import { ChargesCommissionsPage } from './ChargesCommissionsPage';
import { ChargeCommissionDetailPage } from './ChargeCommissionDetailPage';

function renderList() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/transactions/commissions']}>
      <ChargesCommissionsPage />
    </MemoryRouter>
  );
}

function renderDetail() {
  return render(
    <MemoryRouter
      initialEntries={['/super-admin/transactions/commissions/TB-REQ-CHG050']}
    >
      <Routes>
        <Route
          path="/super-admin/transactions/commissions/:recordId"
          element={<ChargeCommissionDetailPage />}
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
    uid: 'sa-1',
  };
  readsEnabled.current = false;
});

describe('Charges route guard for live Reservation Charges', () => {
  it('keeps live Super Admin on the unavailable page when the read gate is off', async () => {
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Charges & Revenue unavailable/i })
      ).toBeTruthy();
    });
    expect(mockList).not.toHaveBeenCalled();
    expect(screen.queryByText('Reservation Charges')).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: /Charges & Revenue unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('opens the live Reservation Charges list for a live Super Admin after the gate', async () => {
    readsEnabled.current = true;
    mockList.mockResolvedValue({
      contract: 'reservation_charges_v1',
      charges: [],
      nextPageToken: null,
      dimensions: {
        reservationCharges: {
          status: 'available',
          source: 'x',
          reason: 'x',
        },
        platformRevenue: { status: 'unavailable', reason: 'x' },
        tellerBudCharges: { status: 'unavailable', reason: 'x' },
        businessRevenue: { status: 'unavailable', reason: 'x' },
        commissions: { status: 'unavailable', reason: 'x' },
        settlements: { status: 'unavailable', reason: 'x' },
        payouts: { status: 'unavailable', reason: 'x' },
        walkInFees: { status: 'not_applicable', reason: 'x' },
        cashPickupTransactionFees: { status: 'not_applicable', reason: 'x' },
        postCaptureRefunds: { status: 'unavailable', reason: 'x' },
        kpiTotals: { status: 'unavailable', reason: 'x' },
        businessDate: { status: 'unavailable', reason: 'x' },
      },
    });
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Reservation Charges' })
      ).toBeTruthy();
    });
    expect(mockList).toHaveBeenCalled();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
  });

  it('loads live detail by charge id and does not use demo data', async () => {
    readsEnabled.current = true;
    mockGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Charge was not found.',
    });
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Charge unavailable' })
      ).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalledWith('TB-REQ-CHG050');
    expect(screen.queryByText(/CHG-001/)).toBeNull();
  });

  it('keeps demo Super Admin on mock Charges & Revenue', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
    };
    readsEnabled.current = true;
    renderList();
    await waitFor(() => {
      expect(document.getElementById('kpi-reservation-charges')).toBeTruthy();
    });
    expect(mockList).not.toHaveBeenCalled();
  });

  it('keeps live Business Owner charges unavailable', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      uid: 'owner-1',
    };
    readsEnabled.current = true;
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Charges & Revenue unavailable/i })
      ).toBeTruthy();
    });
    expect(mockList).not.toHaveBeenCalled();
  });
});
