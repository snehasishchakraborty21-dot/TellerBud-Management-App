/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockCallable = vi.fn();

vi.mock('firebase/functions', () => ({
  httpsCallable: () => mockCallable,
}));

vi.mock('../../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({ currentUser: { uid: 'ba-uid' } }),
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      role: 'business_admin',
      authSource: 'firebase',
      uid: 'ba-uid',
      businessId: 'TB-BIZ-279101',
    },
    logout: vi.fn(),
  }),
}));

vi.mock('../../services/sharedBusinessWalletSummaryService', () => ({
  getSharedBusinessWalletSummaryForRole: async () => ({
    walletProvisioningState: 'provisioned',
    wallet: {
      currency: 'ZMW',
      settledBalanceNgwee: 150000,
      heldBalanceNgwee: 20000,
      availableBalanceNgwee: 130000,
    },
  }),
}));

vi.mock('../../services/businessAdminEndOfDayDeclarationService', () => ({
  listBusinessAdminEndOfDayDeclarationsPage: async () => ({
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka',
    declarations: [],
    nextPageToken: null,
  }),
}));

import { BusinessAdminDashboardSummaryPanel } from './BusinessAdminDashboardSummaryPanel';

function complete(count: number) {
  return { state: 'complete', count };
}

const BACKEND_SUMMARY = {
  registeredAgentCount: 8,
  openWorkShiftCount: complete(0),
  assignedCashPickupAgentAssignedCount: complete(3),
  ownerCashFloatPendingReviewCount: complete(2),
  ownerCashFloatOwnerFulfilledCount: complete(1),
  peerCashFloatSearchingCount: complete(4),
  peerCashFloatMatchedCount: complete(0),
  peerCashFloatInProgressCount: complete(5),
};

function renderPanel() {
  return render(
    <MemoryRouter>
      <BusinessAdminDashboardSummaryPanel
        sessionKey="firebase:business_admin:TB-BIZ-279101:ba-uid"
        sessionBusinessName="TEST Step27I9 Device Business"
        sessionBusinessId="TB-BIZ-279101"
        sessionAccountStatus="Active"
        selectedDate="2026-12-06"
      />
    </MemoryRouter>
  );
}

beforeEach(() => {
  mockCallable.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('BusinessAdminDashboardSummaryPanel backend response', () => {
  it('renders mapped backend counts with session business identity', async () => {
    mockCallable.mockResolvedValue({ data: { summary: BACKEND_SUMMARY } });
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText('TEST Step27I9 Device Business')).toBeTruthy();
    });
    expect(screen.getByText('Business ID: TB-BIZ-279101')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.getByText('Registered Agents')).toBeTruthy();
    expect(screen.getByText('Open attendance shifts')).toBeTruthy();
    expect(screen.getByText('Agent-assigned requests')).toBeTruthy();
    expect(screen.getByText('Pending review')).toBeTruthy();
    expect(screen.getByText('Awaiting Agent receipt')).toBeTruthy();
    expect(screen.getByText('Searching')).toBeTruthy();
    expect(screen.getByText('Matched')).toBeTruthy();
    expect(screen.getByText('In progress')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(mockCallable).toHaveBeenCalledWith({});
  });

  it('renders valid zero counts for an empty business', async () => {
    mockCallable.mockResolvedValue({
      data: {
        summary: {
          registeredAgentCount: 0,
          openWorkShiftCount: complete(0),
          assignedCashPickupAgentAssignedCount: complete(0),
          ownerCashFloatPendingReviewCount: complete(0),
          ownerCashFloatOwnerFulfilledCount: complete(0),
          peerCashFloatSearchingCount: complete(0),
          peerCashFloatMatchedCount: complete(0),
          peerCashFloatInProgressCount: complete(0),
        },
      },
    });
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText('TEST Step27I9 Device Business')).toBeTruthy();
    });
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(8);
    expect(screen.queryByText('Dashboard summary unavailable')).toBeNull();
  });

  it('keeps unavailable completeness and does not show that count as zero', async () => {
    mockCallable.mockResolvedValue({
      data: {
        summary: {
          ...BACKEND_SUMMARY,
          assignedCashPickupAgentAssignedCount: {
            state: 'unavailable',
            reason: 'Cash Pickup list timed out',
          },
        },
      },
    });
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText(/Cash Pickup list timed out/i)).toBeTruthy();
    });
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.getByText('8')).toBeTruthy();
    expect(screen.queryByText('3')).toBeNull();
  });

  it('shows the unavailable state for a malformed response instead of zero counts', async () => {
    mockCallable.mockResolvedValue({
      data: {
        summary: {
          ...BACKEND_SUMMARY,
          registeredAgentCount: -1,
        },
      },
    });
    renderPanel();
    await waitFor(() => {
      expect(screen.getByText('Dashboard summary unavailable')).toBeTruthy();
    });
    expect(
      screen.getByText('Invalid getBusinessAdminDashboardSummary response.')
    ).toBeTruthy();
    expect(screen.queryByText('Registered Agents')).toBeNull();
    expect(screen.queryByText('TEST Step27I9 Device Business')).toBeNull();
  });
});
