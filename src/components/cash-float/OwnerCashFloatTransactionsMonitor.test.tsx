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
import { OWNER_CF_TXN_RECEIPT_NOTE } from '../../types/businessOwnerCashFloatTransactions';

const mockListPage = vi.fn();

vi.mock('../../services/businessOwnerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessOwnerCompletedCashFloatTransaction: vi.fn(),
}));

import { OwnerCashFloatTransactionsMonitor } from './OwnerCashFloatTransactionsMonitor';

const ROW = {
  transactionId: 'owner_cash_float:TB-CFR-000001',
  requestId: 'TB-CFR-000001',
  source: 'owner_cash_float' as const,
  status: 'completed' as const,
  requestType: 'float' as const,
  amountNgwee: 200000,
  amount: '2000.00',
  currency: 'ZMW' as const,
  completedAt: '2026-08-14T12:00:00.000Z',
  vendorType: 'mno' as const,
  vendorName: 'Airtel',
  vendorCode: 'airtel',
  agent: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Booth Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: null,
    boothName: null,
    servicePointName: null,
  },
  ownerFulfilment: {
    deliveredFullAmount: true as const,
    amount: '2000.00',
    amountNgwee: 200000,
    currency: 'ZMW' as const,
    requestType: 'float' as const,
    method: 'manual_float_transfer' as const,
    manualReference: 'REF-OWN-1',
    reportedAt: '2026-08-14T11:00:00.000Z',
    reportedByOwnerId: 'owner-1',
    vendorType: 'mno' as const,
    vendorName: 'Airtel',
    vendorCode: 'airtel',
  },
  agentReceipt: {
    receivedFullAmount: true as const,
    amount: '2000.00',
    amountNgwee: 200000,
    currency: 'ZMW' as const,
    requestType: 'float' as const,
    confirmedAt: '2026-08-14T11:30:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno' as const,
    vendorName: 'Airtel',
    vendorCode: 'airtel',
  },
  receiptNote: OWNER_CF_TXN_RECEIPT_NOTE,
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <OwnerCashFloatTransactionsMonitor />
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

describe('OwnerCashFloatTransactionsMonitor', () => {
  it('shows completed Float vendor, receipt honesty, and filters — no mock actions', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Completed Owner Cash/Float' })
    ).toBeTruthy();
    expect(screen.getByText('Airtel')).toBeTruthy();
    expect(screen.getByText('ZMW 2000.00')).toBeTruthy();
    expect(screen.getByText(/Cairo Road/i)).toBeTruthy();
    expect(
      screen.getAllByText(/not proof of a wallet debit/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/approved and owner_fulfilled/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/paid commission/i)).toBeNull();

    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float type filter/i),
      { target: { value: 'float' } }
    );
    fireEvent.change(
      screen.getByLabelText(/from date filter \(Africa\/Lusaka\)/i),
      { target: { value: '2026-08-01' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          requestType: 'float',
          fromDate: '2026-08-01',
          pageToken: null,
        })
      );
    });
  });

  it('paginates with stable page tokens', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-CFR-000001')).toBeTruthy());

    mockListPage.mockResolvedValue({
      transactions: [
        {
          ...ROW,
          requestId: 'TB-CFR-000099',
          transactionId: 'owner_cash_float:TB-CFR-000099',
        },
      ],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
      expect(screen.getByText('TB-CFR-000099')).toBeTruthy();
    });
  });
});
