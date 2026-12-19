/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin',
    authSource: 'firebase' as const,
    uid: 'sa-1',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

const mockGet = vi.fn();

vi.mock('../services/adminChargesService', () => ({
  getAdminCharge: (...args: unknown[]) => mockGet(...args),
}));

import { LiveAdminReservationChargeDetailPage } from './LiveAdminReservationChargeDetailPage';

function renderDetail(path = '/super-admin/transactions/commissions/TB-REQ-CHG050') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/transactions/commissions/:recordId"
          element={<LiveAdminReservationChargeDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LiveAdminReservationChargeDetailPage', () => {
  it('loads getAdminCharge by route id and shows saved breakdown facts', async () => {
    mockGet.mockResolvedValue({
      contract: 'reservation_charges_v1',
      charge: {
        chargeId: 'TB-REQ-CHG050',
        chargeType: 'reservation_fee',
        service: 'cashPickup',
        currency: 'ZMW',
        currencyState: 'stored',
        reservationFee: '500.00',
        reservationFeeState: 'stored',
        principalAmount: '25000.00',
        principalAmountState: 'stored',
        principalAmountNote:
          'principalAmount is the stored Cash Pickup OTC amount.',
        requestStatus: 'completed',
        holdState: 'settled',
        holdAmount: '500.00',
        holdAmountState: 'stored',
        chargeOutcome: 'captured',
        chargeOutcomeNote:
          'Captured means the Customer wallet Reservation Fee hold was settled.',
        capturedAmount: '500.00',
        capturedAmountState: 'stored',
        releasedAmount: null,
        releasedAmountState: 'not_released',
        customerId: 'customer-charges-a',
        businessId: 'TB-BIZ-991001',
        businessName: 'Charge Business',
        businessState: 'assigned',
        agreedAt: '2026-12-07T12:00:00.000Z',
        capturedAt: '2026-12-07T12:02:00.000Z',
        releasedAt: null,
        businessDate: null,
        agentVisibleShare: '400.00',
        agentVisibleShareState: 'stored',
        agentVisibleShareNote:
          'agentVisibleShare is the saved display-only share of the Reservation Fee. It is not paid earnings, commission, or settlement.',
        transactionType: 'withdrawal',
        feeBreakdown: {
          percentageComponent: '200.00',
          timeComponent: '150.00',
          flatComponent: '150.00',
          totalReservationFee: '500.00',
          agentVisibleShare: '400.00',
        },
        feeBreakdownState: 'stored',
      },
      dimensions: {},
    });
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('TB-REQ-CHG050')).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalledWith('TB-REQ-CHG050');
    expect(screen.getAllByText('ZMW 500.00').length).toBeGreaterThan(0);
    expect(screen.getByText('Charge Business (TB-BIZ-991001)')).toBeTruthy();
    expect(screen.getByText(/not paid earnings/i)).toBeTruthy();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Print/i })).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Reservation Charge' }).closest('.w-full')
    ).toBeTruthy();
  });

  it('shows not-found without substituting a mock charge', async () => {
    mockGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Charge was not found.',
    });
    renderDetail('/super-admin/transactions/commissions/TB-REQ-MISSING');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Charge unavailable' })
      ).toBeTruthy();
    });
    expect(screen.getByText('chargeId: TB-REQ-MISSING')).toBeTruthy();
    expect(screen.queryByText(/ZMW 500/)).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Charge unavailable' }).closest('.w-full')
    ).toBeTruthy();
  });
});
