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
const mockListBusinesses = vi.fn();

vi.mock('../../services/adminPeerCashFloatTransactionsService', () => ({
  listAdminCompletedPeerCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getAdminCompletedPeerCashFloatTransaction: vi.fn(),
}));

vi.mock('../../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

import { AdminPeerCashFloatTransactionsMonitor } from './AdminPeerCashFloatTransactionsMonitor';

const BUSINESSES = [
  {
    businessId: 'TB-BIZ-000001',
    name: 'Cairo Agency',
    status: 'Active',
    ownerPublicId: null,
    ownerName: null,
    ownerEmail: null,
    onboardingApplicationId: null,
    logoInitials: 'CA',
    activatedAt: null,
    createdAt: null,
    updatedAt: null,
  },
  {
    businessId: 'TB-BIZ-000002',
    name: 'Ndola Agency',
    status: 'Active',
    ownerPublicId: null,
    ownerName: null,
    ownerEmail: null,
    onboardingApplicationId: null,
    logoInitials: 'NA',
    activatedAt: null,
    createdAt: null,
    updatedAt: null,
  },
];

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
      <AdminPeerCashFloatTransactionsMonitor />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
});

beforeEach(() => {
  mockListBusinesses.mockResolvedValue(BUSINESSES);
  mockListPage.mockResolvedValue({
    transactions: [ROW],
    nextPageToken: 'page-2',
  });
});

describe('AdminPeerCashFloatTransactionsMonitor', () => {
  it('requires selected business before loading transactions', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListBusinesses).toHaveBeenCalled();
    });
    expect(screen.getByRole('heading', { name: 'Select a Business' })).toBeTruthy();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-ATL-000001')).toBeNull();
    expect(
      screen.getAllByText(/Demo businesses are never used/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Requests from the selected business/i).length
    ).toBeGreaterThan(0);
  });

  it('loads for selected business with type/date filters, pagination, and clears on switch', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByLabelText(/Completed Agent Liquidity Business selector/i)
      ).toBeTruthy();
    });

    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: null,
        })
      );
      expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    });
    expect(screen.getByText('ZMW 1500.00')).toBeTruthy();
    expect(screen.getByText('MTN')).toBeTruthy();
    expect(screen.getByText(/Other Store/i)).toBeTruthy();
    expect(screen.queryByText('TB-STR-MATCHED-FAKE')).toBeNull();
    expect(
      screen.getAllByText(/not a wallet transfer or provider settlement/i)
        .length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();

    fireEvent.change(
      screen.getByLabelText(/Cash\/Float type filter/i),
      { target: { value: 'float' } }
    );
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
          businessId: 'TB-BIZ-000001',
          requestType: 'float',
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
          pageToken: null,
        })
      );
    });

    mockListPage.mockResolvedValue({
      transactions: [
        {
          ...ROW,
          requestId: 'TB-ATL-000099',
          transactionId: 'peer_cash_float:TB-ATL-000099',
        },
      ],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: 'page-2',
        })
      );
    });

    mockListPage.mockClear();
    mockListPage.mockResolvedValue({
      transactions: [],
      nextPageToken: null,
    });
    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000002' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000002',
          pageToken: null,
        })
      );
    });
    expect(screen.queryByText('TB-ATL-000001')).toBeNull();
    expect(screen.queryByText('TB-ATL-000099')).toBeNull();
  });

  it('shows empty and error states after selection', async () => {
    mockListPage.mockResolvedValue({ transactions: [], nextPageToken: null });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Agent Liquidity Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(
        screen.getByText(/No completed Agent Liquidity transactions/i)
      ).toBeTruthy();
    });

    cleanup();
    sessionStorage.clear();
    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message:
        'Completed Agent Liquidity is temporarily unavailable. Please try again shortly.',
    });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Agent Liquidity Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load completed Agent Liquidity/i)
      ).toBeTruthy();
    });
  });

  it('drops stale list responses after business switch', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    mockListPage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirst = resolve;
        })
    );
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Agent Liquidity Business selector/i)
      ).toBeTruthy()
    );

    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => expect(mockListPage).toHaveBeenCalledTimes(1));

    mockListPage.mockResolvedValue({
      transactions: [
        {
          ...ROW,
          requestId: 'TB-ATL-000222',
          transactionId: 'peer_cash_float:TB-ATL-000222',
          requester: { ...ROW.requester, businessId: 'TB-BIZ-000002' },
        },
      ],
      nextPageToken: null,
    });
    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000002' } }
    );
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000222')).toBeTruthy();
    });

    resolveFirst({
      transactions: [ROW],
      nextPageToken: null,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('TB-ATL-000001')).toBeNull();
    expect(screen.getByText('TB-ATL-000222')).toBeTruthy();
  });
});
