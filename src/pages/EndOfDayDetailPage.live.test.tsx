/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetByRef = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getEndOfDayRecordByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as
      | 'business_owner'
      | 'business_admin'
      | 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { EndOfDayDetailPage } from './EndOfDayDetailPage';

function renderDetail(
  path = '/business-owner/attendance-end-of-day/end-of-day/TB-EOD-801'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/attendance-end-of-day/end-of-day/:reference"
          element={<EndOfDayDetailPage />}
        />
        <Route
          path="/business-owner/people/attendance/end-of-day/:reference"
          element={<EndOfDayDetailPage />}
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
});

describe('EndOfDayDetailPage live Owner', () => {
  it('keeps financial EOD honestly unavailable without mock load', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Live End-of-Day unavailable/i })
      ).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText(/^ZMW /)).toBeNull();
    expect(screen.queryByText('Cash Position')).toBeNull();
  });
});

describe('EndOfDayDetailPage live Firebase Business Admin', () => {
  it('shows unavailable on EOD detail aliases without mock cash facts', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /^End-of-Day unavailable$/i })
      ).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText(/^ZMW /)).toBeNull();
    expect(screen.queryByText('Cash Position')).toBeNull();
    cleanup();

    renderDetail('/business-owner/people/attendance/end-of-day/TB-EOD-801');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /^End-of-Day unavailable$/i })
      ).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
  });
});

describe('EndOfDayDetailPage demo preservation', () => {
  it('loads mock EOD detail for local Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetByRef.mockResolvedValue({
      id: 'eod-1',
      reference: 'TB-EOD-801',
      agentId: 'AGT-001',
      agentName: 'Demo Agent',
      agentPhone: '097',
      avatarInitials: 'DA',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo',
      businessCentre: 'Booth',
      businessDate: '06-12-2026',
      availability: 'Available',
      expectedCash: 1000,
      declaredCash: 1000,
      cashVariance: 0,
      status: 'Reconciled',
      timeline: [],
    });
    renderDetail();
    await waitFor(() => {
      expect(mockGetByRef).toHaveBeenCalled();
    });
    expect(screen.getByText('Demo Agent')).toBeTruthy();
    expect(screen.getByText(/Expected Cash/i)).toBeTruthy();
  });
});
