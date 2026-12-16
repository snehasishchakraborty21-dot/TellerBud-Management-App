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

const mockListWalkIn = vi.fn();
const mockListBusinesses = vi.fn();

vi.mock('../../services/adminWalkInService', () => ({
  listAdminWalkInRecordsPage: (...args: unknown[]) => mockListWalkIn(...args),
  getAdminWalkInRecord: vi.fn(),
}));

vi.mock('../../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

import { AdminWalkInMonitor } from './AdminWalkInMonitor';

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
      <AdminWalkInMonitor />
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
  mockListWalkIn.mockResolvedValue({
    records: [ROW],
    nextPageToken: 'page-2',
  });
});

describe('AdminWalkInMonitor', () => {
  it('requires selected business before loading Walk-In records', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListBusinesses).toHaveBeenCalled();
    });
    expect(screen.getByRole('heading', { name: 'Select a Business' })).toBeTruthy();
    expect(mockListWalkIn).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-WLK-000001')).toBeNull();
  });

  it('loads for selected business, supports filters/pagination, and clears on switch', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByLabelText(/Walk-In Business selector/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Walk-In Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => {
      expect(mockListWalkIn).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: null,
        })
      );
      expect(screen.getByText('TB-WLK-000001')).toBeTruthy();
    });
    expect(
      screen.getAllByText(/Recorded — not provider verified/i).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();

    fireEvent.change(screen.getByLabelText(/transaction type filter/i), {
      target: { value: 'deposit' },
    });
    await waitFor(() => {
      expect(mockListWalkIn).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          transactionType: 'deposit',
          pageToken: null,
        })
      );
    });

    mockListWalkIn.mockResolvedValue({
      records: [{ ...ROW, walkInId: 'TB-WLK-000099' }],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListWalkIn).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          pageToken: 'page-2',
        })
      );
    });

    // Switching business clears stale rows and resets cursor.
    mockListWalkIn.mockClear();
    mockListWalkIn.mockResolvedValue({
      records: [],
      nextPageToken: null,
    });
    fireEvent.change(screen.getByLabelText(/Walk-In Business selector/i), {
      target: { value: 'TB-BIZ-000002' },
    });
    await waitFor(() => {
      expect(mockListWalkIn).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000002',
          pageToken: null,
        })
      );
    });
    expect(screen.queryByText('TB-WLK-000001')).toBeNull();
    expect(screen.queryByText('TB-WLK-000099')).toBeNull();
  });

  it('shows empty after selection with no records', async () => {
    mockListWalkIn.mockResolvedValue({ records: [], nextPageToken: null });
    renderMonitor();
    await waitFor(() =>
      expect(screen.getByLabelText(/Walk-In Business selector/i)).toBeTruthy()
    );
    fireEvent.change(screen.getByLabelText(/Walk-In Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => {
      expect(screen.getByText(/No Walk-In activity/i)).toBeTruthy();
    });
  });

  it('shows an empty Business Directory state and does not load records', async () => {
    mockListBusinesses.mockResolvedValue([]);
    renderMonitor();
    await waitFor(() => {
      expect(
        screen.getAllByRole('heading', { name: 'No Businesses available' })
          .length
      ).toBeGreaterThan(0);
    });
    expect(mockListWalkIn).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Select a Business' })).toBeNull();
    expect(
      (screen.getByLabelText(/Walk-In Business selector/i) as HTMLSelectElement)
        .disabled
    ).toBe(true);
  });

  it('labels absent nullable names and vendor fields as Unavailable', async () => {
    mockListWalkIn.mockResolvedValue({
      records: [
        {
          ...ROW,
          vendorName: '',
          vendorCode: '',
          agentDisplayName: null,
          storeName: null,
          boothName: null,
          servicePointName: null,
        },
      ],
      nextPageToken: null,
    });
    renderMonitor();
    await waitFor(() =>
      expect(screen.getByLabelText(/Walk-In Business selector/i)).toBeTruthy()
    );
    fireEvent.change(screen.getByLabelText(/Walk-In Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => {
      expect(screen.getByText('TB-WLK-000001')).toBeTruthy();
    });
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.queryByText('Synth BoothAgent')).toBeNull();
  });

  it('shows retry after a list error and stale-session message', async () => {
    mockListWalkIn.mockRejectedValueOnce({
      kind: 'unauthenticated',
      message:
        'Sign in as a Super Admin to view Agent-reported Walk-In activity.',
    });
    renderMonitor();
    await waitFor(() =>
      expect(screen.getByLabelText(/Walk-In Business selector/i)).toBeTruthy()
    );
    fireEvent.change(screen.getByLabelText(/Walk-In Business selector/i), {
      target: { value: 'TB-BIZ-000001' },
    });
    await waitFor(() => {
      expect(screen.getByText(/Could not load Walk-In activity/i)).toBeTruthy();
    });
    expect(
      screen.getByText(
        /Sign in as a Super Admin to view Agent-reported Walk-In activity/i
      )
    ).toBeTruthy();
    mockListWalkIn.mockResolvedValue({ records: [ROW], nextPageToken: null });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('TB-WLK-000001')).toBeTruthy();
    });
  });
});
