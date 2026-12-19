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

const mockGetRecord = vi.fn();
const mockBaGetRecord = vi.fn();
const mockGetByRef = vi.fn();

vi.mock('../services/businessOwnerWalkInService', () => ({
  getBusinessOwnerWalkInRecord: (...args: unknown[]) => mockGetRecord(...args),
  listBusinessOwnerWalkInRecordsPage: vi.fn(),
}));

vi.mock('../services/businessAdminWalkInService', () => ({
  getBusinessAdminWalkInRecord: (...args: unknown[]) => mockBaGetRecord(...args),
  listBusinessAdminWalkInRecordsPage: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getWalkInTransactionByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { WalkInDetailPage } from './WalkInDetailPage';

const LIVE_RECORD = {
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

function renderLive(path = '/business-owner/walk-in-transactions/TB-WLK-000001') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/walk-in-transactions/:reference"
          element={<WalkInDetailPage />}
        />
        <Route
          path="/business-owner/walk-in-transactions"
          element={<div>Walk-In list</div>}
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
    role: 'business_owner',
    authSource: 'firebase',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  };
  mockGetRecord.mockResolvedValue({ record: LIVE_RECORD });
  mockBaGetRecord.mockResolvedValue({ record: LIVE_RECORD });
  mockGetByRef.mockResolvedValue(null);
});

describe('WalkInDetailPage live Firebase Owner', () => {
  it('shows scoped detail without fees/provider claims and navigates back', async () => {
    renderLive();
    await waitFor(() => {
      expect(mockGetRecord).toHaveBeenCalledWith('TB-WLK-000001');
    });
    expect(screen.getByText('TB-WLK-000001')).toBeTruthy();
    expect(screen.getByText('ZMW 100.00')).toBeTruthy();
    expect(
      screen.getAllByText(/Recorded — not provider verified/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Cairo Road · Counter 1/i)).toBeTruthy();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockBaGetRecord).not.toHaveBeenCalled();
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByText(/Commission|Open API/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.getByText('TB-WLK-000001').closest('.w-full')).toBeTruthy();
    expect(document.querySelector('.max-w-6xl')).toBeNull();
    expect(
      screen.getByText(/not settled volume, revenue, or wallet movement/i)
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Back to Walk-In Activity/i })
    );
    await waitFor(() => expect(screen.getByText('Walk-In list')).toBeTruthy());
  });

  it('marks stale/foreign detail unavailable', async () => {
    mockGetRecord.mockRejectedValue({
      kind: 'not_found',
      message: 'Walk-In activity was not found for this Business Owner.',
    });
    renderLive('/business-owner/walk-in-transactions/TB-WLK-009999');
    await waitFor(() => {
      expect(screen.getByText(/Walk-In activity unavailable/i)).toBeTruthy();
    });
  });
});

describe('WalkInDetailPage live Firebase Business Admin', () => {
  it('loads getBusinessAdminWalkInRecord and never Owner or mock detail', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderLive();
    await waitFor(() => {
      expect(mockBaGetRecord).toHaveBeenCalledWith('TB-WLK-000001');
    });
    expect(screen.getByText('TB-WLK-000001')).toBeTruthy();
    expect(screen.getByText('ZMW 100.00')).toBeTruthy();
    expect(
      screen.getAllByText(/Recorded — not provider verified/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Cairo Road · Counter 1/i)).toBeTruthy();
    expect(mockGetRecord).not.toHaveBeenCalled();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByText(/Commission|Open API/i)).toBeNull();
    expect(screen.getByText('TB-WLK-000001').closest('.w-full')).toBeTruthy();
    expect(document.querySelector('.max-w-6xl')).toBeNull();
  });

  it('shows unavailable for foreign/missing BA records with Back and Refresh', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetRecord.mockRejectedValue({
      kind: 'not_found',
      message: 'Walk-In activity was not found for this Business Admin.',
    });
    renderLive('/business-owner/walk-in-transactions/TB-WLK-009999');
    await waitFor(() => {
      expect(screen.getByText(/Walk-In activity unavailable/i)).toBeTruthy();
    });
    expect(
      screen.getByText(/not found for this Business Admin/i)
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Back to Walk-In Activity/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Refresh$/i })).toBeTruthy();
    expect(mockGetRecord).not.toHaveBeenCalled();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText('ZMW 100.00')).toBeNull();
  });

  it('clears demo Walk-In detail when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetByRef.mockResolvedValue(null);
    renderLive('/business-owner/walk-in-transactions/TB-WLK-DEMO');
    await waitFor(() => {
      expect(mockGetByRef).toHaveBeenCalled();
    });
    expect(mockGetRecord).not.toHaveBeenCalled();
    expect(mockBaGetRecord).not.toHaveBeenCalled();

    mockGetByRef.mockClear();
    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetRecord.mockRejectedValue({
      kind: 'not_found',
      message: 'Walk-In activity was not found for this Business Admin.',
    });
    renderLive('/business-owner/walk-in-transactions/TB-WLK-DEMO');
    await waitFor(() => {
      expect(mockBaGetRecord).toHaveBeenCalled();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockGetRecord).not.toHaveBeenCalled();
    expect(screen.queryByText('Completed')).toBeNull();
  });
});

describe('WalkInDetailPage demo isolation', () => {
  it('keeps prototype detail path for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetByRef.mockResolvedValue(null);
    renderLive();
    await waitFor(() => {
      expect(mockGetByRef).toHaveBeenCalled();
    });
    expect(mockGetRecord).not.toHaveBeenCalled();
    expect(mockBaGetRecord).not.toHaveBeenCalled();
  });
});
