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

vi.mock('../../services/businessAdminPeerCashFloatService', () => ({
  listBusinessAdminPeerCashFloatRequestsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessAdminPeerCashFloatRequest: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual =
    await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import { BusinessAdminPeerCashFloatRequestsMonitor } from './BusinessAdminPeerCashFloatRequestsMonitor';

const SEARCHING = {
  requestId: 'TB-ATL-000001',
  status: 'searching' as const,
  requestType: 'cash' as const,
  amountNgwee: 150000,
  amount: '1500.00',
  currency: 'ZMW' as const,
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  requester: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Requester One',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    businessId: 'TB-BIZ-000001',
  },
  matchedAgent: null,
  createdAt: '2026-08-14T10:00:00.000Z',
  matchedAt: null,
  inProgressAt: null,
  completedAt: null,
  timedOutAt: null,
  cancelledAt: null,
  cancellationReason: null,
  cancelledByPublicAgentId: null,
  noAgentAvailableAt: null,
  receipt: null,
  receiptNote: null,
};

const COMPLETED = {
  ...SEARCHING,
  requestId: 'TB-ATL-000002',
  status: 'completed' as const,
  matchedAgent: {
    publicAgentId: 'TB-AGT-000099',
    displayName: 'Matched Peer',
    storeId: 'TB-STR-000002',
    storeName: 'Other Store',
    boothId: 'TB-BTH-000002',
    boothName: 'Booth 2',
    businessId: 'TB-BIZ-000002',
  },
  completedAt: '2026-08-14T12:00:00.000Z',
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <BusinessAdminPeerCashFloatRequestsMonitor />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    requests: [SEARCHING, COMPLETED],
    nextPageToken: 'page-2',
  });
});

describe('BusinessAdminPeerCashFloatRequestsMonitor', () => {
  it('loads seven statuses, Cash/Float filters, scope label — no action controls', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    });
    expect(screen.getByText('Agent-to-Agent Liquidity')).toBeTruthy();
    expect(
      screen.getAllByText(/Requests from your business/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/matched Agent from this business on a request created under another business/i)
    ).toBeTruthy();

    const statusFilter = screen.getByLabelText(
      /Agent Liquidity status filter/i
    ) as HTMLSelectElement;
    expect(Array.from(statusFilter.options).map((o) => o.value)).toEqual([
      'ALL',
      'searching',
      'matched',
      'in_progress',
      'completed',
      'timed_out',
      'cancelled',
      'no_agent_available',
    ]);

    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);

    fireEvent.change(statusFilter, { target: { value: 'matched' } });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'matched',
          pageToken: null,
        })
      );
    });

    fireEvent.change(screen.getByLabelText(/Agent Liquidity type filter/i), {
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

    expect(screen.queryByRole('button', { name: /Match/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Dispatch/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cancel/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Accept/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reject/i })).toBeNull();
  });

  it('paginates and resets cursors on filter change', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-ATL-000001')).toBeTruthy());

    mockListPage.mockResolvedValueOnce({
      requests: [COMPLETED],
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
      expect(screen.getByText(/No Agent Liquidity requests/i)).toBeTruthy();
    });
    unmount();

    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message: 'Agent Liquidity requests are temporarily unavailable.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getByText(/Could not load Agent Liquidity requests/i)
      ).toBeTruthy();
    });
  });

  it('opens detail route and ignores stale list responses', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-ATL-000001')).toBeTruthy());
    fireEvent.click(screen.getByLabelText(/View TB-ATL-000001/i));
    expect(mockNavigate).toHaveBeenCalledWith(
      '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000001'
    );

    cleanup();
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockListPage
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({
        requests: [SEARCHING],
        nextPageToken: null,
      });
    renderMonitor();
    fireEvent.change(screen.getByLabelText(/Agent Liquidity status filter/i), {
      target: { value: 'completed' },
    });
    await waitFor(() => {
      expect(mockListPage.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    resolveFirst({
      requests: [{ ...SEARCHING, requestId: 'TB-ATL-STALE1' }],
      nextPageToken: null,
    });
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    });
    expect(screen.queryByText('TB-ATL-STALE1')).toBeNull();
  });
});
