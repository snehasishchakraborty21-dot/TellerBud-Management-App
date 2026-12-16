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
import { OWNER_PEER_CF_RECEIPT_NOTE } from '../../types/businessOwnerPeerCashFloatTransactions';

const mockListPage = vi.fn();

vi.mock('../../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessOwnerCompletedPeerCashFloat: vi.fn(),
}));

import { OwnerPeerCashFloatTransactionsMonitor } from './OwnerPeerCashFloatTransactionsMonitor';

const ROW = {
  transactionId: 'peer_cash_float:TB-ATL-000001',
  requestId: 'TB-ATL-000001',
  source: 'peer_cash_float' as const,
  status: 'completed' as const,
  requestType: 'float' as const,
  amountNgwee: 150000,
  amount: '1500.00',
  currency: 'ZMW' as const,
  completedAt: '2026-08-14T10:00:00.000Z',
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  requester: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Requester Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    businessId: 'TB-BIZ-000001',
  },
  matchedAgent: {
    publicAgentId: 'TB-AGT-000099',
    displayName: 'Matched Agent',
    storeId: null,
    storeName: 'Other Store',
    boothId: null,
    boothName: 'Booth A',
    businessId: 'TB-BIZ-000099',
  },
  receipt: {
    receivedFullAmount: true as const,
    amount: '1500.00',
    amountNgwee: 150000,
    currency: 'ZMW' as const,
    recordedAt: '2026-08-14T09:55:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno' as const,
    vendorName: 'MTN',
    vendorCode: 'mtn',
  },
  receiptNote: OWNER_PEER_CF_RECEIPT_NOTE,
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <OwnerPeerCashFloatTransactionsMonitor />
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

describe('OwnerPeerCashFloatTransactionsMonitor', () => {
  it('shows requester-business wording, Float vendor, receipt honesty — no mock actions', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    });
    expect(
      screen.getByRole('heading', { name: 'Completed Agent Liquidity' })
    ).toBeTruthy();
    expect(
      screen.getAllByText(/Requests from your business/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/does not give that other Owner access/i)
    ).toBeTruthy();
    expect(screen.getByText('MTN')).toBeTruthy();
    expect(screen.getByText('ZMW 1500.00')).toBeTruthy();
    expect(screen.getByText(/Other Store/i)).toBeTruthy();
    expect(screen.queryByText('TB-STR-MATCHED-FAKE')).toBeNull();
    expect(
      screen.getAllByText(/not a wallet transfer or provider settlement/i)
        .length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/paid commission/i)).toBeNull();
    expect(
      screen.queryByText(/Searching, matched, in-progress/i)
    ).toBeTruthy();

    fireEvent.change(
      screen.getByLabelText(/Cash\/Float type filter/i),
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

  it('paginates and shows empty/error', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-ATL-000001')).toBeTruthy());

    mockListPage.mockResolvedValue({
      transactions: [
        { ...ROW, requestId: 'TB-ATL-000099', transactionId: 'peer_cash_float:TB-ATL-000099' },
      ],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
      expect(screen.getByText('TB-ATL-000099')).toBeTruthy();
    });

    cleanup();
    mockListPage.mockResolvedValueOnce({ transactions: [], nextPageToken: null });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/No completed Agent Liquidity transactions/i)
      ).toBeTruthy();
    });
  });
});
