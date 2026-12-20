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
import { ADMIN_CP_TXN_FEE_FIELDS_NOTE } from '../../types/adminCashPickupTransactions';

const mockListPage = vi.fn();
const mockListBusinesses = vi.fn();

vi.mock('../../services/adminCashPickupTransactionsService', () => ({
  listAdminCompletedCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getAdminCompletedCashPickupTransaction: vi.fn(),
}));

vi.mock('../../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

import { AdminCashPickupTransactionsMonitor } from './AdminCashPickupTransactionsMonitor';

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
  feeFieldsNote: ADMIN_CP_TXN_FEE_FIELDS_NOTE,
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <AdminCashPickupTransactionsMonitor />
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

describe('AdminCashPickupTransactionsMonitor', () => {
  it('requires selected business before loading transactions', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListBusinesses).toHaveBeenCalled();
    });
    expect(screen.getByRole('heading', { name: 'Select a Business' })).toBeTruthy();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText('req-done-1')).toBeNull();
    expect(
      screen.queryByText(/Demo businesses are never used/i)
    ).toBeNull();
    expect(
      screen.queryByText(/frozen from the assignment snapshot/i)
    ).toBeNull();
  });

  it('loads for selected business with date filters, pagination, and clears on switch', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByLabelText(/Completed Cash Pickup Business selector/i)
      ).toBeTruthy();
    });

    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: null,
        })
      );
      expect(screen.getByText('req-done-1')).toBeTruthy();
    });
    expect(screen.getByText('ZMW 5000.00')).toBeTruthy();
    expect(
      screen.queryByText(/not independent provider settlement/i)
    ).toBeNull();
    expect(
      screen.queryByText(/not paid earnings or commission settlement/i)
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();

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
          requestId: 'req-p2',
          transactionId: 'cash_pickup:req-p2',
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
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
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
    expect(screen.queryByText('req-done-1')).toBeNull();
    expect(screen.queryByText('req-p2')).toBeNull();
  });

  it('shows empty and error states after selection', async () => {
    mockListPage.mockResolvedValue({ transactions: [], nextPageToken: null });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Cash Pickup Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(
        screen.getByText(/No completed Cash Pickup transactions/i)
      ).toBeTruthy();
    });

    cleanup();
    sessionStorage.clear();
    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message:
        'Completed Cash Pickup is temporarily unavailable. Please try again shortly.',
    });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Cash Pickup Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load completed Cash Pickup/i)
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
        screen.getByLabelText(/Completed Cash Pickup Business selector/i)
      ).toBeTruthy()
    );

    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => expect(mockListPage).toHaveBeenCalledTimes(1));

    mockListPage.mockResolvedValue({
      transactions: [
        {
          ...ROW,
          requestId: 'req-biz-2',
          transactionId: 'cash_pickup:req-biz-2',
          assigned: { ...ROW.assigned, businessId: 'TB-BIZ-000002' },
        },
      ],
      nextPageToken: null,
    });
    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000002' } }
    );
    await waitFor(() => {
      expect(screen.getByText('req-biz-2')).toBeTruthy();
    });

    resolveFirst({
      transactions: [ROW],
      nextPageToken: null,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('req-done-1')).toBeNull();
    expect(screen.getByText('req-biz-2')).toBeTruthy();
  });

  it('shows an empty Business Directory state and does not load transactions', async () => {
    mockListBusinesses.mockResolvedValue([]);
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'No Businesses available' })
      ).toBeTruthy();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Select a Business' })).toBeNull();
  });

  it('labels absent Agent names and vendor as Unavailable', async () => {
    mockListPage.mockResolvedValue({
      transactions: [
        {
          ...ROW,
          vendorName: '',
          assigned: { ...ROW.assigned, agentDisplayName: null, storeName: null },
        },
      ],
      nextPageToken: null,
    });
    renderMonitor();
    await waitFor(() =>
      expect(
        screen.getByLabelText(/Completed Cash Pickup Business selector/i)
      ).toBeTruthy()
    );
    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(screen.getByText('req-done-1')).toBeTruthy();
    });
    expect(screen.getAllByText(/Unavailable/).length).toBeGreaterThan(0);
  });
});
