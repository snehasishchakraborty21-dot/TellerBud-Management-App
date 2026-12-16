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

const mockListPage = vi.fn();
const mockNavigate = vi.fn();

vi.mock('../../services/businessAdminCashFloatService', () => ({
  listBusinessAdminCashFloatRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessAdminCashFloatRequest: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import { BusinessAdminCashFloatRequestsMonitor } from './BusinessAdminCashFloatRequestsMonitor';

const PENDING = {
  requestId: 'TB-CFR-000001',
  status: 'pending_review' as const,
  requestType: 'cash' as const,
  amountNgwee: 250000,
  amount: '2500.00',
  currency: 'ZMW' as const,
  businessId: 'TB-BIZ-000001',
  recipientOwnerId: 'owner-1',
  createdByPublicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  servicePointName: null,
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  createdAt: '2026-08-14T10:00:00.000Z',
  decidedAt: null,
  decidedByOwnerId: null,
  rejectionReason: null,
  ownerFulfilment: null,
  agentReceipt: null,
};

const FULFILLED = {
  ...PENDING,
  requestId: 'TB-CFR-000002',
  status: 'owner_fulfilled' as const,
  decidedAt: '2026-08-14T10:30:00.000Z',
  decidedByOwnerId: 'owner-1',
  ownerFulfilment: {
    deliveredFullAmount: true as const,
    amountNgwee: 250000,
    amount: '2500.00',
    currency: 'ZMW' as const,
    requestType: 'cash' as const,
    method: 'physical_cash_handover' as const,
    manualReference: null,
    reportedAt: '2026-08-14T11:00:00.000Z',
    reportedByOwnerId: 'owner-1',
    vendorType: null,
    vendorName: null,
    vendorCode: null,
  },
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <BusinessAdminCashFloatRequestsMonitor />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    requests: [PENDING, FULFILLED],
    nextPageToken: 'page-2',
  });
});

describe('BusinessAdminCashFloatRequestsMonitor', () => {
  it('loads five status options, type filter, and read-only honesty — no mutations', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    });
    expect(screen.getByText('Cash / Float Requests')).toBeTruthy();
    expect(
      screen.getAllByText(/Cash \/ Float requests for your Business/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/Awaiting Agent receipt/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/do not establish a wallet debit/i)
    ).toBeTruthy();

    const statusFilter = screen.getByLabelText(
      /Cash \/ Float status filter/i
    ) as HTMLSelectElement;
    expect(Array.from(statusFilter.options).map((o) => o.value)).toEqual([
      'ALL',
      'pending_review',
      'approved',
      'rejected',
      'owner_fulfilled',
      'completed',
    ]);

    fireEvent.change(statusFilter, { target: { value: 'owner_fulfilled' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'owner_fulfilled',
          pageToken: null,
        })
      );
    });

    fireEvent.change(screen.getByLabelText(/Cash \/ Float type filter/i), {
      target: { value: 'float' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          requestType: 'float',
          pageToken: null,
        })
      );
    });

    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reject/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Report Fulfilment/i })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
  });

  it('paginates and resets cursors on filter change', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-CFR-000001')).toBeTruthy());

    mockListPage.mockResolvedValueOnce({
      requests: [FULFILLED],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
  });

  it('shows empty and error states', async () => {
    mockListPage.mockResolvedValueOnce({
      requests: [],
      nextPageToken: null,
    });
    const { unmount } = renderMonitor();
    await waitFor(() => {
      expect(screen.getByText(/No Cash \/ Float requests/i)).toBeTruthy();
    });
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Cash / Float requests are temporarily unavailable.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load Cash \/ Float requests/i)
      ).toBeTruthy();
    });
  });

  it('opens detail route and ignores stale list responses', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-CFR-000001')).toBeTruthy());
    fireEvent.click(screen.getByLabelText(/View TB-CFR-000001/i));
    expect(mockNavigate).toHaveBeenCalledWith(
      '/business-owner/operations/cash-float-requests/TB-CFR-000001'
    );

    cleanup();
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockListPage
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({
        requests: [PENDING],
        nextPageToken: null,
      });
    renderMonitor();
    fireEvent.change(screen.getByLabelText(/Cash \/ Float status filter/i), {
      target: { value: 'approved' },
    });
    await waitFor(() => {
      expect(mockListPage.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    resolveFirst({
      requests: [{ ...PENDING, requestId: 'TB-CFR-STALE' }],
      nextPageToken: null,
    });
    await waitFor(() => {
      expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    });
    expect(screen.queryByText('TB-CFR-STALE')).toBeNull();
  });
});
