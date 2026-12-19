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

const mockGet = vi.fn();

vi.mock('../../services/businessAdminPeerCashFloatService', () => ({
  getBusinessAdminPeerCashFloatRequest: (...args: unknown[]) => mockGet(...args),
  listBusinessAdminPeerCashFloatRequestsPage: vi.fn(),
}));

import { BusinessAdminPeerCashFloatRequestDetailPanel } from './BusinessAdminPeerCashFloatRequestDetailPanel';

const COMPLETED_WITH_RECEIPT = {
  requestId: 'TB-ATL-000010',
  status: 'completed' as const,
  requestType: 'float' as const,
  amountNgwee: 250000,
  amount: '2500.00',
  currency: 'ZMW' as const,
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'MTN',
  requester: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Requester One',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    businessId: 'TB-BIZ-000001',
  },
  matchedAgent: {
    publicAgentId: 'TB-AGT-000099',
    displayName: 'Matched Peer',
    storeId: 'TB-STR-000002',
    storeName: 'Other Store',
    boothId: 'TB-BTH-000002',
    boothName: 'Booth 2',
    businessId: 'TB-BIZ-000002',
  },
  createdAt: '2026-08-14T10:00:00.000Z',
  matchedAt: '2026-08-14T10:05:00.000Z',
  inProgressAt: '2026-08-14T10:10:00.000Z',
  completedAt: '2026-08-14T12:00:00.000Z',
  timedOutAt: null,
  cancelledAt: null,
  cancellationReason: null,
  cancelledByPublicAgentId: null,
  noAgentAvailableAt: null,
  receipt: {
    receivedFullAmount: true as const,
    amount: '2500.00',
    amountNgwee: 250000,
    currency: 'ZMW' as const,
    recordedAt: '2026-08-14T12:00:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno' as const,
    vendorName: 'MTN',
    vendorCode: 'MTN',
  },
  receiptNote:
    'Receipt fields attest that the requester Agent confirmed receiving the full amount. This is not a wallet transfer or independently verified provider settlement.' as const,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockGet.mockResolvedValue({ request: COMPLETED_WITH_RECEIPT });
});

describe('BusinessAdminPeerCashFloatRequestDetailPanel', () => {
  it('loads completed detail with attestation receipt — no mutation controls', async () => {
    const onBack = vi.fn();
    render(
      <BusinessAdminPeerCashFloatRequestDetailPanel
        requestId="TB-ATL-000010"
        onBack={onBack}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000010')).toBeTruthy();
    });
    expect(mockGet).toHaveBeenCalledWith('TB-ATL-000010');
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Agent full-amount attestation')).toBeTruthy();
    expect(screen.getByText(/not a wallet transfer/i)).toBeTruthy();
    expect(screen.getByText(/Requests from your business/i)).toBeTruthy();
    expect(screen.getByText('TB-ATL-000010').closest('.w-full')).toBeTruthy();
    expect(screen.getByText('Matched Peer')).toBeTruthy();
    expect(screen.getAllByText(/MTN/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Cancel/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Force/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Chat/i })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Back to Agent-to-Agent Liquidity/i })
    );
    expect(onBack).toHaveBeenCalled();
  });

  it('completed with receipt null does not invent receipt details', async () => {
    mockGet.mockResolvedValue({
      request: {
        ...COMPLETED_WITH_RECEIPT,
        receipt: null,
        receiptNote: null,
      },
    });
    render(
      <BusinessAdminPeerCashFloatRequestDetailPanel
        requestId="TB-ATL-000010"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(
        screen.getByText(
          /No Agent full-amount attestation was returned for this completed request/i
        )
      ).toBeTruthy();
    });
    expect(screen.queryByText('Confirmed by')).toBeNull();
  });

  it('pre-match shows matched Agent unavailable', async () => {
    mockGet.mockResolvedValue({
      request: {
        ...COMPLETED_WITH_RECEIPT,
        requestId: 'TB-ATL-000011',
        status: 'searching',
        matchedAgent: null,
        receipt: null,
        receiptNote: null,
        completedAt: null,
        matchedAt: null,
        inProgressAt: null,
        vendorType: null,
        vendorName: null,
        vendorCode: null,
        requestType: 'cash',
      },
    });
    render(
      <BusinessAdminPeerCashFloatRequestDetailPanel
        requestId="TB-ATL-000011"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('Searching')).toBeTruthy();
    });
    expect(screen.getByText(/matched Agent is unavailable/i)).toBeTruthy();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
  });

  it('unavailable detail shows Back and Refresh — never substitutes list data', async () => {
    mockGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Agent Liquidity request was not found for this Business Admin.',
    });
    render(
      <BusinessAdminPeerCashFloatRequestDetailPanel
        requestId="TB-ATL-000099"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Agent Liquidity request unavailable/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('button', { name: /Back to Agent-to-Agent Liquidity/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    expect(screen.queryByText('TB-ATL-000010')).toBeNull();
  });

  it('ignores stale detail responses', async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    const first = new Promise((resolve) => {
      resolveFirst = resolve;
    });
    mockGet
      .mockImplementationOnce(() => first)
      .mockResolvedValueOnce({
        request: {
          ...COMPLETED_WITH_RECEIPT,
          requestId: 'TB-ATL-000012',
        },
      });

    const { rerender } = render(
      <BusinessAdminPeerCashFloatRequestDetailPanel
        requestId="TB-ATL-000011"
        onBack={() => undefined}
      />
    );
    rerender(
      <BusinessAdminPeerCashFloatRequestDetailPanel
        requestId="TB-ATL-000012"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000012')).toBeTruthy();
    });
    resolveFirst({
      request: {
        ...COMPLETED_WITH_RECEIPT,
        requestId: 'TB-ATL-STALE2',
      },
    });
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000012')).toBeTruthy();
    });
    expect(screen.queryByText('TB-ATL-STALE2')).toBeNull();
  });
});
