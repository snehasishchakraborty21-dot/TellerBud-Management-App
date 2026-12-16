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

vi.mock('../../services/businessAdminCashPickupService', () => ({
  listBusinessAdminCashPickupRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessAdminCashPickupRequest: (...args: unknown[]) =>
    mockGetRequest(...args),
}));

import { BusinessAdminCashPickupMonitor } from './BusinessAdminCashPickupMonitor';

const ASSIGNED_ROW = {
  requestId: 'TB-CPR-000001',
  serviceType: 'cashPickup' as const,
  transactionType: 'withdrawal' as const,
  currency: 'ZMW' as const,
  amount: '250.00',
  reservationFee: '5.00',
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  status: 'agent_assigned' as const,
  hasProviderConfirmation: false,
  providerConfirmationNote:
    'hasProviderConfirmation reflects an Agent-entered provider reference only.',
  holdState: 'held' as const,
  assigned: {
    publicAgentId: 'TB-AGT-000001',
    agentDisplayName: 'Synth BoothAgent',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    servicePointLabel: null,
    assignedAt: '2026-12-06T10:00:00.000Z',
  },
  createdAt: '2026-12-06T09:00:00.000Z',
  completedAt: null,
};

const COMPLETED_ROW = {
  ...ASSIGNED_ROW,
  requestId: 'TB-CPR-000002',
  status: 'completed' as const,
  holdState: 'settled' as const,
  hasProviderConfirmation: true,
  completedAt: '2026-12-06T12:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    requests: [ASSIGNED_ROW, COMPLETED_ROW],
    nextPageToken: 'page-2',
  });
  mockGetRequest.mockResolvedValue({ request: ASSIGNED_ROW });
});

describe('BusinessAdminCashPickupMonitor', () => {
  it('loads with assigned/completed filters and BA scope — no PII or payment controls', async () => {
    render(<BusinessAdminCashPickupMonitor />);
    await waitFor(() => {
      expect(screen.getByText('TB-CPR-000001')).toBeTruthy();
    });
    expect(screen.getByText('Assigned Cash Pickup')).toBeTruthy();
    expect(
      screen.getAllByText(/Cash Pickup assigned to your business/i).length
    ).toBeGreaterThan(0);
    const statusFilter = screen.getByLabelText(
      /Cash Pickup status filter/i
    ) as HTMLSelectElement;
    expect(
      Array.from(statusFilter.options).map((o) => o.value)
    ).toEqual(['ALL', 'agent_assigned', 'completed']);
    expect(
      Array.from(statusFilter.options).some((o) =>
        /Finding an Agent|awaiting_agent/i.test(o.text + o.value)
      )
    ).toBe(false);

    fireEvent.change(statusFilter, { target: { value: 'agent_assigned' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'agent_assigned' })
      );
    });
    fireEvent.change(statusFilter, { target: { value: 'completed' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'completed' })
      );
    });
  });

  it('paginates with stable page tokens', async () => {
    render(<BusinessAdminCashPickupMonitor />);
    await waitFor(() => expect(screen.getByText('TB-CPR-000001')).toBeTruthy());

    mockListPage.mockResolvedValueOnce({
      requests: [COMPLETED_ROW],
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
    const { unmount } = render(<BusinessAdminCashPickupMonitor />);
    await waitFor(() => {
      expect(screen.getByText(/No assigned Cash Pickup requests/i)).toBeTruthy();
    });
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Cash Pickup requests are temporarily unavailable.',
    });
    render(<BusinessAdminCashPickupMonitor />);
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load Cash Pickup requests/i)
      ).toBeTruthy();
    });
  });

  it('opens BA get detail; stale/foreign unavailable never substitutes list row', async () => {
    render(<BusinessAdminCashPickupMonitor />);
    await waitFor(() => expect(screen.getByText('TB-CPR-000001')).toBeTruthy());

    fireEvent.click(screen.getByLabelText(/View TB-CPR-000001/i));
    await waitFor(() => {
      expect(mockGetRequest).toHaveBeenCalledWith('TB-CPR-000001');
    });
    expect(
      screen.getByText(
        /Agent-entered provider confirmation — not independently verified/i
      )
    ).toBeTruthy();
    expect(screen.getByText(/Wallet hold state/i)).toBeTruthy();
    expect(screen.queryByText(/\+260977|123456\/78\/1/i)).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /^(Complete|Cancel|Reassign|Pay|Handoff|Accept)$/i,
      })
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Back to list/i }));
    await waitFor(() => expect(screen.getByText('TB-CPR-000001')).toBeTruthy());

    mockGetRequest.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'Cash Pickup request was not found for this Business Admin.',
    });
    fireEvent.click(screen.getByLabelText(/View TB-CPR-000001/i));
    await waitFor(() => {
      expect(screen.getByText(/Cash Pickup unavailable/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Back to list/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry|Refresh/i })).toBeTruthy();
    expect(screen.queryByText('ZMW 250.00')).toBeNull();
  });

  it('ignores stale list responses after a newer filter request', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockListPage
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({
        requests: [ASSIGNED_ROW],
        nextPageToken: null,
      });

    render(<BusinessAdminCashPickupMonitor />);

    fireEvent.change(screen.getByLabelText(/Cash Pickup status filter/i), {
      target: { value: 'completed' },
    });

    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledTimes(2);
    });

    resolveFirst({
      requests: [{ ...ASSIGNED_ROW, requestId: 'TB-CPR-STALE' }],
      nextPageToken: null,
    });

    await waitFor(() => {
      expect(screen.getByText('TB-CPR-000001')).toBeTruthy();
    });
    expect(screen.queryByText('TB-CPR-STALE')).toBeNull();
  });
});
