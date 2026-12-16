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

vi.mock('../../services/businessOwnerCashPickupService', () => ({
  listBusinessOwnerCashPickupRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessOwnerCashPickupRequest: (...args: unknown[]) =>
    mockGetRequest(...args),
}));

import { OwnerCashPickupMonitor } from './OwnerCashPickupMonitor';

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

describe('OwnerCashPickupMonitor', () => {
  it('loads with assigned/completed filters and scope label', async () => {
    render(<OwnerCashPickupMonitor />);
    await waitFor(() => {
      expect(screen.getByText('TB-CPR-000001')).toBeTruthy();
    });
    expect(screen.getByText('Assigned Cash Pickup')).toBeTruthy();
    expect(
      screen.getAllByText(/Assigned to your business/i).length
    ).toBeGreaterThan(0);
    // Status filter options never include unassigned / Finding an Agent
    const statusFilter = screen.getByLabelText(
      /Cash Pickup status filter/i
    ) as HTMLSelectElement;
    expect(
      Array.from(statusFilter.options).map((o) => o.value)
    ).toEqual(['ALL', 'agent_assigned', 'completed']);
    expect(mockListPage).toHaveBeenCalledWith(
      expect.objectContaining({ status: null, pageToken: null })
    );

    fireEvent.change(statusFilter, {
      target: { value: 'agent_assigned' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'agent_assigned' })
      );
    });

    fireEvent.change(statusFilter, {
      target: { value: 'completed' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'completed' })
      );
    });
  });

  it('paginates with stable page tokens', async () => {
    render(<OwnerCashPickupMonitor />);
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
    const { unmount } = render(<OwnerCashPickupMonitor />);
    await waitFor(() => {
      expect(screen.getByText(/No assigned Cash Pickup requests/i)).toBeTruthy();
    });
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Cash Pickup requests are temporarily unavailable.',
    });
    render(<OwnerCashPickupMonitor />);
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load Cash Pickup requests/i)
      ).toBeTruthy();
    });
  });

  it('opens scoped detail and handles stale/foreign unavailable with back', async () => {
    render(<OwnerCashPickupMonitor />);
    await waitFor(() => expect(screen.getByText('TB-CPR-000001')).toBeTruthy());

    fireEvent.click(screen.getByLabelText(/View TB-CPR-000001/i));
    await waitFor(() => {
      expect(mockGetRequest).toHaveBeenCalledWith('TB-CPR-000001');
    });
    expect(
      screen.getAllByText(/Provider confirmation/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/Agent-entered provider confirmation — not independently verified/i)
    ).toBeTruthy();
    expect(screen.getByText(/Wallet hold state/i)).toBeTruthy();
    expect(screen.queryByText(/\+260977|123456\/78\/1/i)).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: /^(Complete|Cancel|Reassign|Pay|Handoff)$/i,
      })
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Back to list/i }));
    await waitFor(() => expect(screen.getByText('TB-CPR-000001')).toBeTruthy());

    mockGetRequest.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'Cash Pickup request was not found for this Business Owner.',
    });
    fireEvent.click(screen.getByLabelText(/View TB-CPR-000001/i));
    await waitFor(() => {
      expect(screen.getByText(/Cash Pickup unavailable/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Back to list/i })).toBeTruthy();
  });
});
