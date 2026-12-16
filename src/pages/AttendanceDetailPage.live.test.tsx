/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetShift = vi.fn();
const mockBaGetShift = vi.fn();
const mockGetAttendanceRecordById = vi.fn();

vi.mock('../services/businessOwnerAgentWorkShiftService', () => ({
  getBusinessOwnerAgentWorkShift: (...args: unknown[]) => mockGetShift(...args),
}));

vi.mock('../services/businessAdminAgentWorkShiftService', () => ({
  getBusinessAdminAgentWorkShift: (...args: unknown[]) => mockBaGetShift(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getAttendanceRecordById: (...args: unknown[]) =>
      mockGetAttendanceRecordById(...args),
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

import { AttendanceDetailPage } from './AttendanceDetailPage';

const COMPLETED_SHIFT = {
  shiftId: 'TB-SHF-000002',
  status: 'completed_shift' as const,
  attendanceKind: 'agent_attendance_shift' as const,
  statusLabel: 'Attendance ended',
  statusDescription:
    'Attendance ended by the Agent. Duration is wall-clock elapsed time between server start and end only — not verified on-site presence, cash reconciliation, or provider verification.',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000002',
  agentDisplayName: 'Ended Agent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
};

function renderLiveDetail(shiftId = 'TB-SHF-000002') {
  return render(
    <MemoryRouter
      initialEntries={[
        `/business-owner/attendance-end-of-day/attendance/shift/${shiftId}`,
      ]}
    >
      <Routes>
        <Route
          path="/business-owner/attendance-end-of-day/attendance/shift/:shiftId"
          element={<AttendanceDetailPage />}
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

describe('AttendanceDetailPage live Owner shift detail', () => {
  it('loads getBusinessOwnerAgentWorkShift and shows attendance time fields', async () => {
    mockGetShift.mockResolvedValue({ shift: COMPLETED_SHIFT });
    renderLiveDetail();
    await waitFor(() => {
      expect(screen.getByText('Ended Agent')).toBeTruthy();
    });
    expect(mockGetShift).toHaveBeenCalledWith('TB-SHF-000002');
    expect(mockGetShift.mock.calls[0][0]).not.toEqual(
      expect.objectContaining({ businessId: expect.anything() })
    );
    expect(screen.getByText('Attendance time')).toBeTruthy();
    expect(screen.getByText('8 hrs 25 min')).toBeTruthy();
    expect(screen.getByText('Cairo Road · Booth A')).toBeTruthy();
    expect(screen.getByText('2026-12-06')).toBeTruthy();
    expect(screen.getAllByText('Attendance ended').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/does not verify on-site presence or reconcile cash/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(screen.queryByText(/Declared Cash/i)).toBeNull();
    expect(screen.queryByText(/Reconciled/i)).toBeNull();
    expect(mockGetAttendanceRecordById).not.toHaveBeenCalled();
  });

  it('shows not-found for cross-business / missing shifts', async () => {
    mockGetShift.mockRejectedValue({
      kind: 'not_found',
      message: 'Attendance shift was not found for this Business Owner.',
    });
    renderLiveDetail('TB-SHF-999999');
    await waitFor(() => {
      expect(screen.getByText(/Attendance Shift Not Found/i)).toBeTruthy();
    });
    expect(
      screen.getByText(/not found for this Business Owner/i)
    ).toBeTruthy();
  });

  it('keeps demo detail on mock service for non-live sessions', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAttendanceRecordById.mockResolvedValue({
      id: 'att-1',
      agentId: 'AGT-001',
      agentName: 'Demo Agent',
      agentPhone: '0970000000',
      avatarInitials: 'DA',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo',
      businessCentre: 'Lusaka',
      date: '06-12-2026',
      checkInTime: '07:45 AM',
      status: 'Checked In',
      assignment: 'None',
      lastActive: 'Today',
      timeline: [],
    });

    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/attendance-end-of-day/attendance/AGT-001/06-12-2026',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/attendance-end-of-day/attendance/:agentId/:date"
            element={<AttendanceDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Demo Agent')).toBeTruthy();
    });
    expect(mockGetShift).not.toHaveBeenCalled();
    expect(mockGetAttendanceRecordById).toHaveBeenCalled();
  });
});

describe('AttendanceDetailPage live Firebase Business Admin', () => {
  it('loads getBusinessAdminAgentWorkShift and never Owner or mock detail', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetShift.mockResolvedValue({ shift: COMPLETED_SHIFT });
    renderLiveDetail();
    await waitFor(() => {
      expect(screen.getByText('Ended Agent')).toBeTruthy();
    });
    expect(mockBaGetShift).toHaveBeenCalledWith('TB-SHF-000002');
    expect(mockGetShift).not.toHaveBeenCalled();
    expect(mockGetAttendanceRecordById).not.toHaveBeenCalled();
    expect(screen.getByText('Attendance time')).toBeTruthy();
    expect(screen.getByText('8 hrs 25 min')).toBeTruthy();
    expect(screen.getByText('Cairo Road · Booth A')).toBeTruthy();
    expect(
      screen.getByText(/open shift is not online presence/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
  });

  it('shows not-found for foreign/missing BA shifts with Back and Refresh', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetShift.mockRejectedValue({
      kind: 'not_found',
      message: 'Attendance shift was not found for this Business Admin.',
    });
    renderLiveDetail('TB-SHF-999999');
    await waitFor(() => {
      expect(screen.getByText(/Attendance Shift Not Found/i)).toBeTruthy();
    });
    expect(
      screen.getByText(/not found for this Business Admin/i)
    ).toBeTruthy();
    expect(screen.getByText(/Back to Attendance/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    expect(mockGetShift).not.toHaveBeenCalled();
    expect(mockGetAttendanceRecordById).not.toHaveBeenCalled();
    expect(screen.queryByText('Ended Agent')).toBeNull();
  });

  it('does not substitute demo on people alias without shiftId', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/people/attendance/attendance/AGT-001/06-12-2026',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/people/attendance/attendance/:agentId/:date"
            element={<AttendanceDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText(/Attendance Shift Not Found/i)).toBeTruthy();
    });
    expect(mockGetAttendanceRecordById).not.toHaveBeenCalled();
    expect(mockGetShift).not.toHaveBeenCalled();
    expect(mockBaGetShift).not.toHaveBeenCalled();
  });
});
