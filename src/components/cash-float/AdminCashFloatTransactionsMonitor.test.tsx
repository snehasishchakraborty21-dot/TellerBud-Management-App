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
const mockListBusinesses = vi.fn();

vi.mock('../../services/adminCashFloatTransactionsService', () => ({
  listAdminCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getAdminCompletedCashFloatTransaction: vi.fn(),
}));

vi.mock('../../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

import { AdminCashFloatTransactionsMonitor } from './AdminCashFloatTransactionsMonitor';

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
      <AdminCashFloatTransactionsMonitor />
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

describe('AdminCashFloatTransactionsMonitor', () => {
  it('requires selected business before loading transactions', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListBusinesses).toHaveBeenCalled();
    });
    expect(screen.getByRole('heading', { name: 'Select a Business' })).toBeTruthy();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-CFR-000001')).toBeNull();
    expect(
      screen.getAllByText(/Demo businesses are never used/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/selected Business/i).length
    ).toBeGreaterThan(0);
  });

  it('loads for selected business with type/date filters, pagination, and clears on switch', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i)
      ).toBeTruthy();
    });

    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: null,
        })
      );
      expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    });
    expect(screen.getByText('ZMW 2000.00')).toBeTruthy();
    expect(screen.getByText('Airtel')).toBeTruthy();
    expect(screen.getByText(/Cairo Road/i)).toBeTruthy();
    expect(
      screen.getAllByText(/not proof of a wallet debit/i).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
    expect(
      screen.getAllByText(/approved.*owner_fulfilled/i).length
    ).toBeGreaterThan(0);

    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float type filter/i),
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
          requestId: 'TB-CFR-000099',
          transactionId: 'owner_cash_float:TB-CFR-000099',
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
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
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
    expect(screen.queryByText('TB-CFR-000001')).toBeNull();
    expect(screen.queryByText('TB-CFR-000099')).toBeNull();
  });

  it('shows empty and error states after selection', async () => {
    mockListPage.mockResolvedValue({ transactions: [], nextPageToken: null });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(
        screen.getByText(/No completed Owner Cash\/Float transactions/i)
      ).toBeTruthy();
    });

    cleanup();
    sessionStorage.clear();
    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message:
        'Completed Owner Cash/Float is temporarily unavailable. Please try again shortly.',
    });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load completed Owner Cash\/Float/i)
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
        screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i)
      ).toBeTruthy()
    );

    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => expect(mockListPage).toHaveBeenCalledTimes(1));

    mockListPage.mockResolvedValue({
      transactions: [
        {
          ...ROW,
          requestId: 'TB-CFR-000222',
          transactionId: 'owner_cash_float:TB-CFR-000222',
        },
      ],
      nextPageToken: null,
    });
    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000002' } }
    );
    await waitFor(() => {
      expect(screen.getByText('TB-CFR-000222')).toBeTruthy();
    });

    resolveFirst({
      transactions: [ROW],
      nextPageToken: null,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('TB-CFR-000001')).toBeNull();
    expect(screen.getByText('TB-CFR-000222')).toBeTruthy();
  });
});
