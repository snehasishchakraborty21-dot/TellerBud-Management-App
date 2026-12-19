/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetByRef = vi.fn();
const mockGetClosure = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getEndOfDayRecordByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
  },
}));

const mockGetOwnerShift = vi.fn();

vi.mock('../services/businessAdminEndOfDayService', () => ({
  getBusinessAdminEndOfDayClosure: (...args: unknown[]) =>
    mockGetClosure(...args),
}));

vi.mock('../services/businessOwnerAgentWorkShiftService', () => ({
  getBusinessOwnerAgentWorkShift: (...args: unknown[]) =>
    mockGetOwnerShift(...args),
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

const OWNER_SHIFT = {
  shiftId: 'TB-SHF-000801',
  status: 'completed_shift' as const,
  attendanceKind: 'agent_attendance_shift' as const,
  statusLabel: 'Attendance ended',
  statusDescription: 'Attendance ended by the Agent.',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000801',
  agentDisplayName: 'Owner Detail Agent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
  expectedCash: 9000,
  declaredCash: 8000,
  variance: -1000,
};

describe('EndOfDayDetailPage live Owner', () => {
  it('loads the route shiftId directly and ignores financial fields', async () => {
    mockGetOwnerShift.mockResolvedValue({ shift: OWNER_SHIFT });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(mockGetOwnerShift).toHaveBeenCalledWith('TB-SHF-000801');
    });
    expect(screen.getByText('Owner Detail Agent')).toBeTruthy();
    expect(screen.getByText('TB-SHF-000801')).toBeTruthy();
    expect(screen.getByText('Attendance ended')).toBeTruthy();
    expect(screen.getByText(/Agent attendance shift/i)).toBeTruthy();
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockGetClosure).not.toHaveBeenCalled();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(screen.queryByText('9000')).toBeNull();
    expect(screen.queryByText(/^ZMW /)).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
  });

  it('loads the same shiftId again on a fresh mount', async () => {
    mockGetOwnerShift.mockResolvedValue({ shift: OWNER_SHIFT });
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => expect(mockGetOwnerShift).toHaveBeenCalledTimes(1));
    cleanup();
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => expect(mockGetOwnerShift).toHaveBeenCalledTimes(2));
    expect(mockGetOwnerShift).toHaveBeenLastCalledWith('TB-SHF-000801');
  });

  it('shows not-found for a missing or other-business shift without mock data', async () => {
    mockGetOwnerShift.mockRejectedValueOnce({
      code: 'functions/not-found',
      message: 'Work shift was not found.',
    });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000999'
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Work shift was not found/i })).toBeTruthy();
    });
    expect(screen.queryByText('Owner Detail Agent')).toBeNull();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockGetClosure).not.toHaveBeenCalled();
    expect(mockGetOwnerShift).toHaveBeenCalledWith('TB-SHF-000999');
  });

  it('does not show a shift whose id does not match the route', async () => {
    mockGetOwnerShift.mockResolvedValue({
      shift: { ...OWNER_SHIFT, shiftId: 'TB-SHF-000802', agentDisplayName: 'Other Agent' },
    });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Work shift was not found/i })).toBeTruthy();
    });
    expect(screen.queryByText('Other Agent')).toBeNull();
    expect(screen.queryByText('Owner Detail Agent')).toBeNull();
  });

  it('does not call the shift read for a non-shift reference', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Work shift was not found/i })).toBeTruthy();
    });
    expect(mockGetOwnerShift).not.toHaveBeenCalled();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(mockGetClosure).not.toHaveBeenCalled();
  });
});

const CLOSURE = {
  closureId: 'TB-SHF-000801',
  recordKind: 'agent_attendance_shift' as const,
  attendanceStatus: 'completed_shift' as const,
  statusLabel: 'Attendance ended',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000801',
  agentDisplayName: 'Detail Agent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
  expectedCash: 9000,
};

describe('EndOfDayDetailPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('loads the route closureId directly and ignores financial fields', async () => {
    mockGetClosure.mockResolvedValue({ closure: CLOSURE });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(mockGetClosure).toHaveBeenCalledWith('TB-SHF-000801');
    });
    expect(screen.getByText('Detail Agent')).toBeTruthy();
    expect(screen.getByText('TB-SHF-000801')).toBeTruthy();
    expect(screen.getByText(/Agent attendance shift/i)).toBeTruthy();
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(screen.queryByText('9000')).toBeNull();
    expect(screen.queryByText(/^ZMW /)).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
  });

  it('loads the same closureId again on a fresh mount', async () => {
    mockGetClosure.mockResolvedValue({ closure: CLOSURE });
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => expect(mockGetClosure).toHaveBeenCalledTimes(1));
    cleanup();
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => expect(mockGetClosure).toHaveBeenCalledTimes(2));
    expect(mockGetClosure).toHaveBeenLastCalledWith('TB-SHF-000801');
  });

  it('shows not-found without another closure', async () => {
    mockGetClosure.mockResolvedValueOnce({ closure: CLOSURE });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => expect(screen.getByText('Detail Agent')).toBeTruthy());
    cleanup();

    mockGetClosure.mockRejectedValueOnce({
      code: 'functions/not-found',
      message: 'End-of-Day record was not found.',
    });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000999'
    );
    await waitFor(() => {
      expect(screen.getByText(/End-of-Day record was not found/i)).toBeTruthy();
    });
    expect(screen.queryByText('Detail Agent')).toBeNull();
    expect(mockGetClosure).toHaveBeenLastCalledWith('TB-SHF-000999');
  });

  it('does not show a closure whose id does not match the route', async () => {
    mockGetClosure.mockResolvedValue({
      closure: { ...CLOSURE, closureId: 'TB-SHF-000802', agentDisplayName: 'Other Agent' },
    });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByText(/End-of-Day record was not found/i)).toBeTruthy();
    });
    expect(screen.queryByText('Other Agent')).toBeNull();
    expect(screen.queryByText('Detail Agent')).toBeNull();
  });

  it('does not call the closure read for a non-shift reference', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText(/End-of-Day record was not found/i)).toBeTruthy();
    });
    expect(mockGetClosure).not.toHaveBeenCalled();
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
    expect(mockGetClosure).not.toHaveBeenCalled();
    expect(screen.getByText('Demo Agent')).toBeTruthy();
    expect(screen.getByText(/Expected Cash/i)).toBeTruthy();
  });
});

function expectEodWidth() {
  const page = document.getElementById('end-of-day-detail-page');
  expect(page).toBeTruthy();
  expect(page?.className).toContain('w-full');
  expect(page?.className).not.toContain('max-w-2xl');
  expect(document.querySelector('.max-w-2xl')).toBeNull();
  expect(document.querySelector('.max-w-xl')).toBeNull();
}

describe('EndOfDayDetailPage live title and width', () => {
  it('covers Owner loading, error, not-found, populated, and alias width', async () => {
    let resolveShift: (value: unknown) => void = () => undefined;
    mockGetOwnerShift.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveShift = resolve;
        })
    );
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    expect(screen.getByText(/Loading agent attendance shift/i)).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { name: /Agent attendance shift/i })
    ).toHaveLength(1);
    expectEodWidth();

    resolveShift({ shift: OWNER_SHIFT });
    await waitFor(() => {
      expect(screen.getByText('Owner Detail Agent')).toBeTruthy();
    });
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expectEodWidth();

    cleanup();
    mockGetOwnerShift.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'Attendance shift is temporarily unavailable.',
    });
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expect(
      screen.getAllByRole('heading', { name: /Agent attendance shift/i })
    ).toHaveLength(1);
    expectEodWidth();

    cleanup();
    mockGetOwnerShift.mockRejectedValueOnce({
      code: 'functions/not-found',
      message: 'Work shift was not found.',
    });
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000999'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Work shift was not found/i })
      ).toBeTruthy();
    });
    expectEodWidth();
  });

  it('covers Business Admin loading, error, not-found, populated, and alias width', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    let resolveClosure: (value: unknown) => void = () => undefined;
    mockGetClosure.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveClosure = resolve;
        })
    );
    renderDetail(
      '/business-owner/attendance-end-of-day/end-of-day/TB-SHF-000801'
    );
    expect(screen.getByText(/Loading agent attendance shift/i)).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { name: /Agent attendance shift/i })
    ).toHaveLength(1);
    expectEodWidth();

    resolveClosure({ closure: CLOSURE });
    await waitFor(() => {
      expect(screen.getByText('Detail Agent')).toBeTruthy();
    });
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expectEodWidth();

    cleanup();
    mockGetClosure.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'End-of-Day closure is temporarily unavailable.',
    });
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000801'
    );
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    expectEodWidth();

    cleanup();
    mockGetClosure.mockRejectedValueOnce({
      code: 'functions/not-found',
      message: 'End-of-Day record was not found.',
    });
    renderDetail(
      '/business-owner/people/attendance/end-of-day/TB-SHF-000999'
    );
    await waitFor(() => {
      expect(screen.getByText(/End-of-Day record was not found/i)).toBeTruthy();
    });
    expectEodWidth();
  });
});
