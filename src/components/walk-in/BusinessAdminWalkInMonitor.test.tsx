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

vi.mock('../../services/businessAdminWalkInService', () => ({
  listBusinessAdminWalkInRecordsPage: (...args: unknown[]) =>
    mockListPage(...args),
  getBusinessAdminWalkInRecord: vi.fn(),
}));

vi.mock('../../services/businessOwnerWalkInService', () => ({
  listBusinessOwnerWalkInRecordsPage: vi.fn(),
  getBusinessOwnerWalkInRecord: vi.fn(),
}));

import { BusinessAdminWalkInMonitor } from './BusinessAdminWalkInMonitor';

const ROW = {
  walkInId: 'TB-WLK-000001',
  status: 'recorded' as const,
  activityKind: 'agent_reported_walk_in' as const,
  statusLabel: 'Recorded (Agent-reported activity)',
  statusDescription:
    'Agent-reported Walk-In activity. Not provider-verified completion.',
  transactionType: 'withdrawal' as const,
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  amountNgwee: 25000,
  amount: '250.00',
  currency: 'ZMW' as const,
  publicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Counter 1',
  servicePointName: null,
  recordedAt: '2026-12-06T10:00:00.000Z',
  providerVerificationStatus: 'unverified' as const,
  providerConfirmedAt: null,
};

function renderMonitor() {
  return render(
    <MemoryRouter>
      <BusinessAdminWalkInMonitor />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    records: [ROW],
    nextPageToken: 'page-2',
  });
});

describe('BusinessAdminWalkInMonitor', () => {
  it('loads with type/date filters and honest status — no financial claims', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('TB-WLK-000001')).toBeTruthy();
    });
    expect(screen.getByText('Agent-Reported Walk-In Activity')).toBeTruthy();
    expect(
      screen.getAllByText(/Recorded — not provider verified/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/Provider verification not recorded/i)
    ).toBeTruthy();
    expect(screen.getByText('ZMW 250.00')).toBeTruthy();
    expect(screen.getByText(/Cairo Road/i)).toBeTruthy();
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByText('Paid')).toBeNull();
    expect(screen.queryByText('Settled')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/service earnings/i)).toBeNull();
    expect(screen.queryByText(/\+260/)).toBeNull();

    fireEvent.change(
      screen.getByLabelText(/Walk-In transaction type filter/i),
      { target: { value: 'deposit' } }
    );
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          transactionType: 'deposit',
          pageToken: null,
        })
      );
    });

    fireEvent.change(screen.getByLabelText(/from date filter/i), {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(screen.getByLabelText(/to date filter/i), {
      target: { value: '2026-12-06' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          fromDate: '2026-12-01',
          toDate: '2026-12-06',
          pageToken: null,
        })
      );
    });
  });

  it('paginates with cursor tokens and never invents a total', async () => {
    renderMonitor();
    await waitFor(() => expect(screen.getByText('TB-WLK-000001')).toBeTruthy());
    expect(screen.getByText(/Showing/i).textContent).toMatch(/1 on this page/);
    expect(screen.getByText(/more available/i)).toBeTruthy();

    mockListPage.mockResolvedValue({
      records: [{ ...ROW, walkInId: 'TB-WLK-000099' }],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
      expect(screen.getByText('TB-WLK-000099')).toBeTruthy();
    });
  });

  it('shows empty and error states', async () => {
    mockListPage.mockResolvedValueOnce({
      records: [],
      nextPageToken: null,
    });
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText(/No Walk-In activity/i)).toBeTruthy();
    });

    cleanup();
    mockListPage.mockRejectedValueOnce({
      kind: 'service_unavailable',
      message:
        'Walk-In activity is temporarily unavailable. Please try again shortly.',
    });
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText(/Could not load Walk-In activity/i)).toBeTruthy();
    });
  });
});
