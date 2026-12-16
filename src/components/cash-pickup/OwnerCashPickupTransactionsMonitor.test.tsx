/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { OWNER_CP_TXN_FEE_FIELDS_NOTE } from '../../types/businessOwnerCashPickupTransactions';

const mockListPage = vi.fn();

vi.mock('../../services/businessOwnerCashPickupTransactionsService', () => ({
  listBusinessOwnerCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessOwnerCashPickupTransaction: vi.fn(),
}));

import { OwnerCashPickupTransactionsMonitor } from './OwnerCashPickupTransactionsMonitor';

const ROW = {
  transactionId: 'cash_pickup:req-done-1',
  requestId: 'req-done-1',
  source: 'cash_pickup' as const,
  serviceType: 'cashPickup' as const,
  status: 'completed' as const,
  transactionType: 'withdrawal' as const,
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  amountNgwee: 500000,
  amount: '5000.00',
  currency: 'ZMW' as const,
  completedAt: '2026-08-14T10:00:00.000Z',
  assigned: {
    publicAgentId: 'TB-AGT-000001',
    agentDisplayName: 'Synth BoothAgent',
    businessId: 'TB-BIZ-000001',
    businessName: 'Live Agency',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    servicePointLabel: null,
    assignedAt: '2026-08-14T09:00:00.000Z',
  },
  reservationFee: '50.00',
  agentVisibleShare: '35.00',
  feeFieldsNote: OWNER_CP_TXN_FEE_FIELDS_NOTE,
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <OwnerCashPickupTransactionsMonitor />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    transactions: [ROW],
    nextPageToken: 'page-2',
  });
});

describe('OwnerCashPickupTransactionsMonitor', () => {
  it('loads completed-only rows with Lusaka dates and honest fee wording — no mock actions', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('req-done-1')).toBeTruthy();
    });
    expect(screen.getByText('Completed Cash Pickup')).toBeTruthy();
    expect(screen.getByText('ZMW 5000.00')).toBeTruthy();
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/not independent provider settlement/i)
    ).toBeTruthy();
    expect(screen.getByText(/not paid earnings or commission settlement/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
    expect(screen.queryByText(/paid commission/i)).toBeNull();
    expect(screen.queryByText(/\+260/)).toBeNull();

    fireEvent.change(
      screen.getByLabelText(/from date filter \(Africa\/Lusaka\)/i),
      { target: { value: '2026-08-01' } }
    );
    fireEvent.change(
      screen.getByLabelText(/to date filter \(Africa\/Lusaka\)/i),
      { target: { value: '2026-08-14' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
          pageToken: null,
        })
      );
    });
  });

  it('shows empty and error states', async () => {
    mockListPage.mockResolvedValueOnce({
      transactions: [],
      nextPageToken: null,
    });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/No completed Cash Pickup transactions/i)
      ).toBeTruthy();
    });

    cleanup();
    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message:
        'Completed Cash Pickup transactions are temporarily unavailable. Please try again shortly.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load completed Cash Pickup transactions/i)
      ).toBeTruthy();
    });
  });

  it('paginates with stable page tokens', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('req-done-1')).toBeTruthy());

    mockListPage.mockResolvedValue({
      transactions: [{ ...ROW, requestId: 'req-p2', transactionId: 'cash_pickup:req-p2' }],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
      expect(screen.getByText('req-p2')).toBeTruthy();
    });
  });
});
