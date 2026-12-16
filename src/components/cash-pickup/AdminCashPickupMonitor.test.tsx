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

const mockListPage = vi.fn();
const mockGetRequest = vi.fn();

vi.mock('../../services/adminCashPickupService', () => ({
  listAdminCashPickupRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getAdminCashPickupRequest: (...args: unknown[]) => mockGetRequest(...args),
}));

import { AdminCashPickupMonitor } from './AdminCashPickupMonitor';

const AWAITING_ROW = {
  requestId: 'TB-CPR-000100',
  serviceType: 'cashPickup' as const,
  transactionType: 'withdrawal' as const,
  currency: 'ZMW' as const,
  amount: '500.00',
  reservationFee: '10.00',
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  status: 'awaiting_agent' as const,
  acceptanceDeadlinePassed: true,
  hasProviderConfirmation: false,
  providerConfirmationNote:
    'hasProviderConfirmation reflects an Agent-entered provider reference only.',
  holdState: 'held' as const,
  assignment: {
    state: 'unassigned' as const,
    publicAgentId: null,
    agentDisplayName: null,
    businessId: null,
    businessName: null,
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    servicePointLabel: null,
    assignedAt: null,
    businessUnknownNote: null,
  },
  dispatch: {
    ledgerStatus: 'offers_sent',
    summary: 'offers_sent' as const,
    note: 'Dispatch ledger note.',
  },
  createdAt: '2026-12-06T09:00:00.000Z',
  assignedAt: null,
  cancelledAt: null,
  expiredAt: null,
  completedAt: null,
};

const UNKNOWN_BIZ_ROW = {
  ...AWAITING_ROW,
  requestId: 'TB-CPR-000101',
  status: 'agent_assigned' as const,
  acceptanceDeadlinePassed: false,
  assignment: {
    state: 'assigned_business_unknown' as const,
    publicAgentId: 'TB-AGT-000001',
    agentDisplayName: null,
    businessId: null,
    businessName: null,
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    servicePointLabel: null,
    assignedAt: '2026-12-06T10:00:00.000Z',
    businessUnknownNote:
      'Assigned before an immutable business snapshot was saved.',
  },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    requests: [AWAITING_ROW, UNKNOWN_BIZ_ROW],
    nextPageToken: 'page-2',
  });
  mockGetRequest.mockResolvedValue({ request: AWAITING_ROW });
});

describe('AdminCashPickupMonitor', () => {
  it('loads status tabs including all five exact statuses', async () => {
    render(<AdminCashPickupMonitor />);
    await waitFor(() => expect(screen.getByText('TB-CPR-000100')).toBeTruthy());
    expect(screen.getByText('Cash Pickup Requests')).toBeTruthy();
    expect(screen.getByText(/Deadline passed/i)).toBeTruthy();
    expect(screen.getByText('Business assignment unavailable')).toBeTruthy();

    const statusFilter = screen.getByLabelText(
      /Cash Pickup status filter/i
    ) as HTMLSelectElement;
    expect(Array.from(statusFilter.options).map((o) => o.value)).toEqual([
      'ALL',
      'awaiting_agent',
      'agent_assigned',
      'completed',
      'cancelled',
      'expired',
    ]);

    fireEvent.change(statusFilter, { target: { value: 'awaiting_agent' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'awaiting_agent', pageToken: null })
      );
    });
  });

  it('paginates with stable tokens and resets on status change', async () => {
    render(<AdminCashPickupMonitor />);
    await waitFor(() => expect(screen.getByText('TB-CPR-000100')).toBeTruthy());

    mockListPage.mockResolvedValueOnce({
      requests: [UNKNOWN_BIZ_ROW],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
  });

  it('opens detail with deadline wording and no PII/actions; get errors clear detail', async () => {
    render(<AdminCashPickupMonitor />);
    await waitFor(() => expect(screen.getByText('TB-CPR-000100')).toBeTruthy());

    fireEvent.click(screen.getByLabelText(/View TB-CPR-000100/i));
    await waitFor(() => {
      expect(mockGetRequest).toHaveBeenCalledWith('TB-CPR-000100');
    });
    expect(
      screen.getByText(/Acceptance deadline passed — stored status remains/i)
    ).toBeTruthy();
    expect(
      screen.getAllByText(/Agent-entered provider confirmation/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Saved dispatch ledger/i)).toBeTruthy();
    expect(screen.queryByText(/\+260977|123456\/78\/1/i)).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /^(Complete|Cancel|Reassign|Pay|Approve|Force)$/i,
      })
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Back to list/i }));
    await waitFor(() => expect(screen.getByText('TB-CPR-000100')).toBeTruthy());

    mockGetRequest.mockRejectedValueOnce({
      kind: 'ambiguous_request_id',
      message:
        'Cash Pickup request id matches multiple documents. Refusing to open an ambiguous result.',
    });
    fireEvent.click(screen.getByLabelText(/View TB-CPR-000100/i));
    await waitFor(() => {
      expect(screen.getByText(/Cash Pickup unavailable/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Back to list/i })).toBeTruthy();
    expect(screen.queryByText(/ZMW 500\.00/)).toBeNull();
  });

  it('shows empty and error list states', async () => {
    mockListPage.mockResolvedValueOnce({
      requests: [],
      nextPageToken: null,
    });
    const { unmount } = render(<AdminCashPickupMonitor />);
    await waitFor(() => {
      expect(screen.getByText(/No Cash Pickup requests/i)).toBeTruthy();
    });
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Cash Pickup requests are temporarily unavailable.',
    });
    render(<AdminCashPickupMonitor />);
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load Cash Pickup requests/i)
      ).toBeTruthy();
    });
  });
});
