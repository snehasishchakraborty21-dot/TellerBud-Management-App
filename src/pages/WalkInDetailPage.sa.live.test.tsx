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
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetAdmin = vi.fn();
const mockGetOwner = vi.fn();
const mockGetByRef = vi.fn();

vi.mock('../services/adminWalkInService', () => ({
  getAdminWalkInRecord: (...args: unknown[]) => mockGetAdmin(...args),
  listAdminWalkInRecordsPage: vi.fn(),
}));

vi.mock('../services/businessOwnerWalkInService', () => ({
  getBusinessOwnerWalkInRecord: (...args: unknown[]) => mockGetOwner(...args),
  listBusinessOwnerWalkInRecordsPage: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getWalkInTransactionByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { WalkInDetailPage } from './WalkInDetailPage';

const RECORD = {
  walkInId: 'TB-WLK-000001',
  status: 'recorded' as const,
  activityKind: 'agent_reported_walk_in' as const,
  statusLabel: 'Recorded (Agent-reported activity)',
  statusDescription:
    'Agent-reported Walk-In activity. Not provider-verified completion.',
  transactionType: 'purchase' as const,
  vendorType: 'mno' as const,
  vendorName: 'Airtel',
  vendorCode: 'airtel',
  amountNgwee: 10000,
  amount: '100.00',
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

function renderSa(
  path = '/super-admin/walk-in-transactions/TB-WLK-000001?businessId=TB-BIZ-000001'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/walk-in-transactions/:reference"
          element={<WalkInDetailPage />}
        />
        <Route
          path="/super-admin/walk-in-transactions"
          element={<div>SA Walk-In list</div>}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
  };
  mockGetAdmin.mockResolvedValue({ record: RECORD });
  mockGetOwner.mockResolvedValue({ record: RECORD });
  mockGetByRef.mockResolvedValue(null);
});

describe('WalkInDetailPage live Firebase Super Admin', () => {
  it('loads scoped detail with businessId and navigates back', async () => {
    renderSa();
    await waitFor(() => {
      expect(mockGetAdmin).toHaveBeenCalledWith({
        businessId: 'TB-BIZ-000001',
        walkInId: 'TB-WLK-000001',
      });
    });
    expect(mockGetOwner).not.toHaveBeenCalled();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.getByText('ZMW 100.00')).toBeTruthy();
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /Back to Walk-In Activity/i })
    );
    await waitFor(() => expect(screen.getByText('SA Walk-In list')).toBeTruthy());
  });

  it('shows distinct Business not found vs Walk-In not found', async () => {
    mockGetAdmin.mockRejectedValue({
      kind: 'business_not_found',
      message: 'Business not found.',
    });
    renderSa(
      '/super-admin/walk-in-transactions/TB-WLK-000001?businessId=TB-BIZ-009999'
    );
    await waitFor(() => {
      expect(screen.getByText('Business not found.')).toBeTruthy();
    });

    cleanup();
    mockGetAdmin.mockRejectedValue({
      kind: 'not_found',
      message: 'Walk-In activity was not found.',
    });
    renderSa();
    await waitFor(() => {
      expect(screen.getByText('Walk-In activity was not found.')).toBeTruthy();
    });
  });

  it('gates detail without businessId', async () => {
    renderSa('/super-admin/walk-in-transactions/TB-WLK-000001');
    await waitFor(() => {
      expect(
        screen.getByText(/Select a Business before opening Walk-In detail/i)
      ).toBeTruthy();
    });
    expect(mockGetAdmin).not.toHaveBeenCalled();
  });

  it('shows Unavailable for absent nullable Walk-In names and service point', async () => {
    mockGetAdmin.mockResolvedValue({
      record: {
        ...RECORD,
        vendorName: '',
        vendorCode: '',
        agentDisplayName: null,
        storeName: null,
        boothName: null,
        servicePointName: null,
      },
    });
    renderSa();
    await waitFor(() => {
      expect(screen.getAllByText(/Unavailable/).length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Synth BoothAgent')).toBeNull();
  });
});
