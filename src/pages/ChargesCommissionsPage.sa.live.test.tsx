/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-1',
  },
}));

const mockList = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../services/adminChargesService', () => ({
  listAdminCharges: (...args: unknown[]) => mockList(...args),
}));

import { ChargesCommissionsPage } from './ChargesCommissionsPage';

const dimensions = {
  reservationCharges: {
    status: 'available' as const,
    source: 'customers/{customerId}/requests/{requestId}',
    reason: 'stored',
  },
  platformRevenue: { status: 'unavailable' as const, reason: 'n/a' },
  tellerBudCharges: { status: 'unavailable' as const, reason: 'n/a' },
  businessRevenue: { status: 'unavailable' as const, reason: 'n/a' },
  commissions: { status: 'unavailable' as const, reason: 'n/a' },
  settlements: { status: 'unavailable' as const, reason: 'n/a' },
  payouts: { status: 'unavailable' as const, reason: 'n/a' },
  walkInFees: { status: 'not_applicable' as const, reason: 'n/a' },
  cashPickupTransactionFees: { status: 'not_applicable' as const, reason: 'n/a' },
  postCaptureRefunds: { status: 'unavailable' as const, reason: 'n/a' },
  kpiTotals: { status: 'unavailable' as const, reason: 'n/a' },
  businessDate: { status: 'unavailable' as const, reason: 'n/a' },
};

function renderPage(path = '/super-admin/transactions/commissions') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ChargesCommissionsPage />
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
  mockList.mockResolvedValue({
    contract: 'reservation_charges_v1',
    charges: [],
    nextPageToken: null,
    dimensions,
  });
});

describe('ChargesCommissionsPage live Firebase Super Admin', () => {
  it('mounts the live Reservation Charges list without mock KPIs or exports', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Reservation Charges' })
      ).toBeTruthy();
    });
    expect(mockList).toHaveBeenCalled();
    expect(screen.queryByText(/TellerBud Charges/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Download/i })).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
    expect(
      screen.getByText(/Revenue, commissions, payouts, settlements, refunds, KPI totals/i)
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Reservation Charges' }).closest('.w-full')
    ).toBeTruthy();
  });

  it('preserves demo Charges & Revenue for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
      uid: 'demo-sa',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Charges & Revenue unavailable/i,
        })
      ).toBeNull();
    });
    expect(document.getElementById('kpi-reservation-charges')).toBeTruthy();
    expect(mockList).not.toHaveBeenCalled();
    expect(
      document.getElementById('kpi-reservation-charges')?.closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-7xl')).toBeNull();
  });

  it('keeps Firebase Business Owner charges unavailable guard', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      uid: 'owner-1',
    };
    renderPage('/business-owner/transactions/commissions');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Charges & Revenue unavailable/i })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/not connected to Firebase Management read contracts/i)
    ).toBeTruthy();
    expect(mockList).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: /Charges & Revenue unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('keeps Firebase Business Admin charges unavailable guard', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      uid: 'ba-1',
    };
    renderPage('/business-owner/transactions/commissions');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Charges & Revenue unavailable/i })
      ).toBeTruthy();
    });
    expect(mockList).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });
});
