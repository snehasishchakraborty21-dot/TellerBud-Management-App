/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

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

const mockList = vi.fn();

vi.mock('../services/adminChargesService', () => ({
  listAdminCharges: (...args: unknown[]) => mockList(...args),
}));

import { LiveAdminReservationChargesPage } from './LiveAdminReservationChargesPage';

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

function charge(overrides?: Record<string, unknown>) {
  return {
    chargeId: 'TB-REQ-CHG010',
    chargeType: 'reservation_fee',
    service: 'cashPickup',
    currency: 'ZMW',
    currencyState: 'stored',
    reservationFee: '0.00',
    reservationFeeState: 'stored',
    principalAmount: '25000.00',
    principalAmountState: 'stored',
    principalAmountNote: 'OTC principal',
    requestStatus: 'completed',
    holdState: 'settled',
    holdAmount: '0.00',
    holdAmountState: 'stored',
    chargeOutcome: 'captured',
    chargeOutcomeNote: 'not TellerBud revenue',
    capturedAmount: null,
    capturedAmountState: 'missing',
    releasedAmount: null,
    releasedAmountState: 'not_released',
    customerId: 'customer-charges-a',
    businessId: 'TB-BIZ-991001',
    businessName: 'Charge Business',
    businessState: 'assigned',
    agreedAt: '2026-12-07T12:00:00.000Z',
    capturedAt: null,
    releasedAt: null,
    businessDate: null,
    agentVisibleShare: '0.00',
    agentVisibleShareState: 'stored',
    agentVisibleShareNote: 'not paid earnings',
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <LiveAdminReservationChargesPage />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LiveAdminReservationChargesPage', () => {
  it('shows stored zero fees and missing capture receipts without totals', async () => {
    mockList.mockResolvedValue({
      contract: 'reservation_charges_v1',
      charges: [charge()],
      nextPageToken: null,
      dimensions,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('TB-REQ-CHG010')).toBeTruthy();
    });
    expect(screen.getByText('ZMW 0.00')).toBeTruthy();
    expect(screen.getByText('Missing receipt')).toBeTruthy();
    expect(screen.getByText('Not released')).toBeTruthy();
    expect(
      screen.getByText(
        /Revenue, commissions, payouts, settlements, refunds, KPI totals/i
      )
    ).toBeTruthy();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Reservation Charges' }).closest('.w-full')
    ).toBeTruthy();
    expect(mockList).toHaveBeenCalledWith({
      pageSize: 20,
      status: null,
      pageToken: null,
    });
  });

  it('shows an empty state for a complete empty page', async () => {
    mockList.mockResolvedValue({
      contract: 'reservation_charges_v1',
      charges: [],
      nextPageToken: null,
      dimensions,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('No Reservation Charges.')).toBeTruthy();
    });
  });

  it('paginates with the server cursor and retries list errors', async () => {
    mockList
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message:
          'Reservation Charges are temporarily unavailable. Please try again shortly.',
      })
      .mockResolvedValueOnce({
        contract: 'reservation_charges_v1',
        charges: [charge()],
        nextPageToken: 'page-2',
        dimensions,
      })
      .mockResolvedValueOnce({
        contract: 'reservation_charges_v1',
        charges: [charge({ chargeId: 'TB-REQ-CHG011' })],
        nextPageToken: null,
        dimensions,
      });
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Load more' })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => {
      expect(screen.getByText('TB-REQ-CHG011')).toBeTruthy();
    });
    expect(mockList).toHaveBeenLastCalledWith({
      pageSize: 20,
      status: null,
      pageToken: 'page-2',
    });
    expect(screen.queryByText(/2 charges total|total count of 2/i)).toBeNull();
  });
});
