/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.fn();
const mockListAll = vi.fn();
const mockBaListPage = vi.fn();
const mockBaListAll = vi.fn();
const mockBaEodList = vi.fn();
const mockGetAttendanceRecords = vi.fn();
const mockGetEndOfDayRecords = vi.fn();

vi.mock('../services/businessOwnerAgentWorkShiftService', () => ({
  listBusinessOwnerAgentWorkShiftsPage: (...args: unknown[]) =>
    mockListPage(...args),
  listAllBusinessOwnerAgentWorkShifts: (...args: unknown[]) =>
    mockListAll(...args),
}));

vi.mock('../services/businessAdminAgentWorkShiftService', () => ({
  listBusinessAdminAgentWorkShiftsPage: (...args: unknown[]) =>
    mockBaListPage(...args),
  listAllBusinessAdminAgentWorkShifts: (...args: unknown[]) =>
    mockBaListAll(...args),
}));

vi.mock('../services/businessAdminEndOfDayService', () => ({
  listBusinessAdminEndOfDayClosuresPage: (...args: unknown[]) =>
    mockBaEodList(...args),
  getBusinessAdminEndOfDayClosure: vi.fn(),
}));

const mockOwnerDeclarations = vi.fn();
const mockAdminDeclarations = vi.fn();

vi.mock('../services/businessOwnerEndOfDayDeclarationService', () => ({
  listBusinessOwnerEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockOwnerDeclarations(...args),
  getBusinessOwnerEndOfDayDeclaration: vi.fn(),
  reviewBusinessOwnerEndOfDayDeclaration: vi.fn(),
}));

vi.mock('../services/businessAdminEndOfDayDeclarationService', () => ({
  listBusinessAdminEndOfDayDeclarationsPage: (...args: unknown[]) =>
    mockAdminDeclarations(...args),
  getBusinessAdminEndOfDayDeclaration: vi.fn(),
  reviewBusinessAdminEndOfDayDeclaration: vi.fn(),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getAttendanceRecords: (...args: unknown[]) =>
      mockGetAttendanceRecords(...args),
    getEndOfDayRecords: (...args: unknown[]) => mockGetEndOfDayRecords(...args),
    subscribe: () => () => undefined,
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

vi.mock('../context/BusinessOwnerDateContext', () => ({
  useBusinessOwnerDate: () => ({
    selectedDate: '2026-12-06',
    setSelectedDate: vi.fn(),
  }),
}));

import { AttendanceEndOfDayPage } from './AttendanceEndOfDayPage';

const OPEN_SHIFT = {
  shiftId: 'TB-SHF-000001',
  status: 'open_shift' as const,
  attendanceKind: 'agent_attendance_shift' as const,
  statusLabel: 'Attendance open',
  statusDescription: 'Agent-started attendance shift.',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T05:45:00.000Z',
  endedAt: null,
  durationMs: null,
};

const COMPLETED_SHIFT = {
  ...OPEN_SHIFT,
  shiftId: 'TB-SHF-000002',
  status: 'completed_shift' as const,
  statusLabel: 'Attendance ended',
  publicAgentId: 'TB-AGT-000002',
  agentDisplayName: 'Ended Agent',
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
};

function renderPage(path = '/business-owner/attendance-end-of-day') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AttendanceEndOfDayPage />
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
  mockListPage.mockResolvedValue({ shifts: [], nextPageToken: null });
  mockListAll.mockResolvedValue([]);
  mockBaListPage.mockResolvedValue({ shifts: [], nextPageToken: null });
  mockBaListAll.mockResolvedValue([]);
  mockBaEodList.mockResolvedValue({
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka',
    closures: [],
    nextPageToken: null,
  });
  const emptyDeclarations = {
    businessDate: '2026-12-06',
    timeZone: 'Africa/Lusaka' as const,
    declarations: [],
    nextPageToken: null,
  };
  mockOwnerDeclarations.mockResolvedValue(emptyDeclarations);
  mockAdminDeclarations.mockResolvedValue(emptyDeclarations);
});

describe('AttendanceEndOfDayPage live Owner attendance', () => {
  it('shows empty live attendance without mock rows or financial fields', async () => {
    renderPage();
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalled();
    });
    expect(mockGetAttendanceRecords).not.toHaveBeenCalled();
    expect(screen.getByText(/No attendance shifts found/i)).toBeTruthy();
    expect(
      screen.getByText(/does not verify on-site presence or reconcile cash/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(screen.queryByText(/Reconciled/i)).toBeNull();
    expect(mockListPage.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('renders populated live shifts with attendance time and statuses', async () => {
    mockListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT, COMPLETED_SHIFT],
      nextPageToken: null,
    });
    mockListAll.mockResolvedValue([OPEN_SHIFT, COMPLETED_SHIFT]);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    });
    expect(screen.getByText('Ended Agent')).toBeTruthy();
    expect(screen.getAllByText('Attendance open').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Attendance ended').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cairo Road · Booth A').length).toBeGreaterThan(0);
    expect(screen.getByText('In progress')).toBeTruthy();
    expect(screen.getByText('8 hrs 25 min')).toBeTruthy();
    expect(screen.queryByText(/^Expected Cash$/i)).toBeNull();
    expect(screen.queryByText(/^Declared Cash$/i)).toBeNull();
  });

  it('applies AND filters and resets pagination', async () => {
    mockListPage.mockResolvedValue({ shifts: [OPEN_SHIFT], nextPageToken: null });
    mockListAll.mockResolvedValue([OPEN_SHIFT]);
    renderPage();
    await waitFor(() => expect(mockListPage).toHaveBeenCalled());

    mockListPage.mockClear();
    fireEvent.change(screen.getByLabelText('Attendance status'), {
      target: { value: 'open_shift' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'open_shift',
          businessDate: '2026-12-06',
          pageToken: null,
        })
      );
    });
  });

  it('uses server pagination without inventing a total from one page', async () => {
    mockListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT],
      nextPageToken: 'page-2',
    });
    mockListAll.mockResolvedValue([OPEN_SHIFT, COMPLETED_SHIFT]);
    renderPage();
    await waitFor(() => screen.getByText('Synth BoothAgent'));

    expect(screen.getByText(/Showing/i).textContent).toMatch(/1 on this page/);
    expect(screen.getByText(/more available/i)).toBeTruthy();
    expect(screen.queryByText(/of 1 records/i)).toBeNull();

    mockListPage.mockResolvedValue({
      shifts: [COMPLETED_SHIFT],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
    expect(screen.getByText('Ended Agent')).toBeTruthy();
  });

  it('hides mock EOD financial list and actions in live mode', async () => {
    renderPage('/business-owner/attendance-end-of-day?tab=eod');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /No agent attendance shifts/i })).toBeTruthy();
    });
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expect(mockBaEodList).not.toHaveBeenCalled();
    expect(mockGetEndOfDayRecords).not.toHaveBeenCalled();
    expect(screen.queryByText(/Live End-of-Day unavailable/i)).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Expected Cash/i })).toBeNull();
    expect(screen.queryByText(/^Pending Review$/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reconcile/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    for (const call of mockListPage.mock.calls) {
      expect(call[0]).not.toHaveProperty('businessId');
    }
  });

  it('preserves demo mock path for non-live sessions', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAttendanceRecords.mockResolvedValue({
      items: [
        {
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
        },
      ],
      total: 1,
      metrics: {
        totalAgents: 1,
        checkedIn: 1,
        checkedOut: 0,
        notCheckedIn: 0,
        noAttendanceRecord: 0,
      },
    });
    mockGetEndOfDayRecords.mockResolvedValue({
      items: [],
      total: 0,
      metrics: {
        totalAgents: 0,
        pendingSubmission: 0,
        pendingReview: 0,
        reconciled: 0,
        exceptions: 0,
      },
    });

    renderPage();
    await waitFor(() => {
      expect(mockGetAttendanceRecords).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.getByText('Demo Agent')).toBeTruthy();
    expect(screen.getAllByText('Checked In').length).toBeGreaterThan(0);
  });
});

describe('AttendanceEndOfDayPage live Owner End-of-Day', () => {
  it('lists the selected business date with status and agent filters', async () => {
    mockListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT],
      nextPageToken: null,
    });
    renderPage('/business-owner/attendance-end-of-day?tab=eod');
    await waitFor(() => screen.getByText('Synth BoothAgent'));
    expect(screen.getByText('TB-SHF-000001')).toBeTruthy();
    expect(screen.getAllByText('Attendance open').length).toBeGreaterThan(0);
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expect(mockListPage).toHaveBeenCalledWith(
      expect.objectContaining({
        businessDate: '2026-12-06',
        status: null,
        pageToken: null,
      })
    );
    expect(mockBaEodList).not.toHaveBeenCalled();
    expect(mockGetEndOfDayRecords).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Agent public ID'), {
      target: { value: 'TB-AGT-000002' },
    });
    fireEvent.change(screen.getByLabelText('Attendance status'), {
      target: { value: 'completed_shift' },
    });
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          businessDate: '2026-12-06',
          agentPublicId: 'TB-AGT-000002',
          status: 'completed_shift',
          pageToken: null,
        })
      );
    });
    for (const call of mockListPage.mock.calls) {
      expect(call[0]).not.toHaveProperty('businessId');
    }
  });

  it('pages with the server cursor and retries a failed list', async () => {
    mockListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT],
      nextPageToken: 'page-2',
    });
    renderPage('/business-owner/attendance-end-of-day?tab=eod');
    await waitFor(() => screen.getByText('Synth BoothAgent'));
    expect(screen.getByText(/more available/i)).toBeTruthy();

    mockListPage.mockResolvedValue({
      shifts: [COMPLETED_SHIFT],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2', businessDate: '2026-12-06' })
      );
    });
    expect(screen.getByText('Ended Agent')).toBeTruthy();
    expect(screen.getAllByText('Attendance ended').length).toBeGreaterThan(0);

    mockListPage.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'unavailable',
    });
    fireEvent.click(screen.getByRole('button', { name: /Refresh agent attendance shifts/i }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    mockListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));
    await waitFor(() => expect(screen.getByText('Synth BoothAgent')).toBeTruthy());
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(screen.queryByText(/Declared Cash/i)).toBeNull();
    expect(screen.queryByText(/Variance/i)).toBeNull();
  });
});

describe('AttendanceEndOfDayPage live Firebase Business Admin', () => {
  it('loads BA shifts only — not Owner callables, mock rows, or financial fields', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT, COMPLETED_SHIFT],
      nextPageToken: null,
    });
    mockBaListAll.mockResolvedValue([OPEN_SHIFT, COMPLETED_SHIFT]);
    renderPage('/business-owner/attendance-end-of-day');

    await waitFor(() => {
      expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
    });
    expect(mockBaListPage).toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockListAll).not.toHaveBeenCalled();
    expect(mockGetAttendanceRecords).not.toHaveBeenCalled();
    expect(screen.getByText('Ended Agent')).toBeTruthy();
    expect(
      screen.getByText(/open shift is not online presence/i)
    ).toBeTruthy();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
    expect(mockBaListPage.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('applies BA filters and cursor pagination without inventing totals', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT],
      nextPageToken: 'page-2',
    });
    mockBaListAll.mockResolvedValue([OPEN_SHIFT, COMPLETED_SHIFT]);
    renderPage();
    await waitFor(() => screen.getByText('Synth BoothAgent'));

    mockBaListPage.mockClear();
    fireEvent.change(screen.getByLabelText('Attendance status'), {
      target: { value: 'completed_shift' },
    });
    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'completed_shift',
          businessDate: '2026-12-06',
          pageToken: null,
        })
      );
    });

    mockBaListPage.mockResolvedValue({
      shifts: [COMPLETED_SHIFT],
      nextPageToken: null,
    });
    // Re-seed first page token stack via reload path: click Next from first render
    cleanup();
    mockBaListPage.mockResolvedValue({
      shifts: [OPEN_SHIFT],
      nextPageToken: 'page-2',
    });
    mockBaListAll.mockResolvedValue([OPEN_SHIFT, COMPLETED_SHIFT]);
    renderPage();
    await waitFor(() => screen.getByText('Synth BoothAgent'));
    expect(screen.getByText(/Showing/i).textContent).toMatch(/1 on this page/);
    expect(screen.getByText(/more available/i)).toBeTruthy();

    mockBaListPage.mockResolvedValue({
      shifts: [COMPLETED_SHIFT],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
    expect(screen.getByText('Ended Agent')).toBeTruthy();
  });

  it('keeps End-of-Day on attendance shifts without cash or export controls', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaEodList.mockResolvedValue({
      businessDate: '2026-12-06',
      timeZone: 'Africa/Lusaka',
      closures: [
        {
          closureId: 'TB-SHF-000010',
          recordKind: 'agent_attendance_shift',
          attendanceStatus: 'completed_shift',
          statusLabel: 'Attendance ended',
          businessId: 'TB-BIZ-009901',
          businessDate: '2026-12-06',
          timeZone: 'Africa/Lusaka',
          publicAgentId: 'TB-AGT-000010',
          agentDisplayName: 'Shift Agent',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
          storeName: 'Cairo Road',
          boothName: 'Booth A',
          servicePointName: null,
          startedAt: '2026-12-06T05:45:00.000Z',
          endedAt: '2026-12-06T14:10:00.000Z',
          durationMs: 30_300_000,
          expectedCash: 5000,
          variance: 12,
        },
      ],
      nextPageToken: null,
    });
    renderPage('/business-owner/people/attendance?tab=eod');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Agent attendance shifts/i })).toBeTruthy();
    });
    expect(screen.getByText('Shift Agent')).toBeTruthy();
    expect(screen.getByText(/Cash reconciliation is unavailable/i)).toBeTruthy();
    expect(mockBaEodList).toHaveBeenCalledWith(
      expect.objectContaining({
        businessDate: '2026-12-06',
        pageToken: null,
      })
    );
    expect(mockBaEodList.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(mockBaEodList.mock.calls[0][0]).not.toHaveProperty('status');
    expect(mockGetEndOfDayRecords).not.toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByRole('columnheader', { name: /Expected Cash/i })).toBeNull();
    expect(screen.queryByText(/5000/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Live End-of-Day unavailable/i)).toBeNull();
  });

  it('clears demo attendance when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAttendanceRecords.mockResolvedValue({
      items: [
        {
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
        },
      ],
      total: 1,
      metrics: {
        totalAgents: 1,
        checkedIn: 1,
        checkedOut: 0,
        notCheckedIn: 0,
        noAttendanceRecord: 0,
      },
    });
    mockGetEndOfDayRecords.mockResolvedValue({
      items: [],
      total: 0,
      metrics: {
        totalAgents: 0,
        pendingSubmission: 0,
        pendingReview: 0,
        reconciled: 0,
        exceptions: 0,
      },
    });

    const { rerender } = renderPage();
    await waitFor(() => {
      expect(mockGetAttendanceRecords).toHaveBeenCalled();
    });
    expect(screen.getByText('Demo Agent')).toBeTruthy();

    mockGetAttendanceRecords.mockClear();
    mockBaListPage.mockResolvedValue({ shifts: [OPEN_SHIFT], nextPageToken: null });
    mockBaListAll.mockResolvedValue([OPEN_SHIFT]);
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter initialEntries={['/business-owner/attendance-end-of-day']}>
        <AttendanceEndOfDayPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(mockBaListPage).toHaveBeenCalled();
    });
    expect(mockGetAttendanceRecords).not.toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(screen.getByText('Synth BoothAgent')).toBeTruthy();
  });

  it('preserves demo Attendance for local BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetAttendanceRecords.mockResolvedValue({
      items: [
        {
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
        },
      ],
      total: 1,
      metrics: {
        totalAgents: 1,
        checkedIn: 1,
        checkedOut: 0,
        notCheckedIn: 0,
        noAttendanceRecord: 0,
      },
    });
    mockGetEndOfDayRecords.mockResolvedValue({
      items: [],
      total: 0,
      metrics: {
        totalAgents: 0,
        pendingSubmission: 0,
        pendingReview: 0,
        reconciled: 0,
        exceptions: 0,
      },
    });
    renderPage();
    await waitFor(() => {
      expect(mockGetAttendanceRecords).toHaveBeenCalled();
    });
    expect(mockListPage).not.toHaveBeenCalled();
    expect(mockBaListPage).not.toHaveBeenCalled();
    expect(mockBaEodList).not.toHaveBeenCalled();
    expect(screen.getByText('Demo Agent')).toBeTruthy();
  });
});

const OPEN_CLOSURE = {
  closureId: 'TB-SHF-000011',
  recordKind: 'agent_attendance_shift' as const,
  attendanceStatus: 'open_shift' as const,
  statusLabel: 'Attendance open',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka' as const,
  publicAgentId: 'TB-AGT-000011',
  agentDisplayName: 'Open Shift Agent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  servicePointName: null,
  startedAt: '2026-12-06T06:00:00.000Z',
  endedAt: null,
  durationMs: null,
};

const ENDED_CLOSURE = {
  ...OPEN_CLOSURE,
  closureId: 'TB-SHF-000012',
  attendanceStatus: 'completed_shift' as const,
  statusLabel: 'Attendance ended',
  publicAgentId: 'TB-AGT-000012',
  agentDisplayName: 'Ended Shift Agent',
  endedAt: '2026-12-06T15:00:00.000Z',
  durationMs: 32_400_000,
};

describe('AttendanceEndOfDayPage live Business Admin End-of-Day', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('shows an empty attendance-shift list without mock End-of-Day rows', async () => {
    renderPage('/business-owner/attendance-end-of-day?tab=eod');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /No agent attendance shifts/i })).toBeTruthy();
    });
    expect(mockGetEndOfDayRecords).not.toHaveBeenCalled();
    expect(mockListPage).not.toHaveBeenCalled();
    expect(screen.queryByText(/Expected Cash/i)).toBeNull();
  });

  it('retries a failed list without sending businessId', async () => {
    mockBaEodList.mockRejectedValueOnce({
      code: 'functions/unavailable',
      message: 'unavailable',
    });
    renderPage('/business-owner/attendance-end-of-day?tab=eod');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeTruthy();
    });
    mockBaEodList.mockResolvedValue({
      businessDate: '2026-12-06',
      timeZone: 'Africa/Lusaka',
      closures: [OPEN_CLOSURE],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));
    await waitFor(() => {
      expect(screen.getByText('Open Shift Agent')).toBeTruthy();
    });
    expect(mockBaEodList.mock.calls.length).toBeGreaterThanOrEqual(2);
    for (const call of mockBaEodList.mock.calls) {
      expect(call[0]).not.toHaveProperty('businessId');
    }
  });

  it('applies attendance status and server cursor pagination', async () => {
    mockBaEodList.mockResolvedValue({
      businessDate: '2026-12-06',
      timeZone: 'Africa/Lusaka',
      closures: [OPEN_CLOSURE],
      nextPageToken: 'page-2',
    });
    renderPage('/business-owner/attendance-end-of-day?tab=eod');
    await waitFor(() => screen.getByText('Open Shift Agent'));
    expect(screen.getByText(/more available/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Attendance status'), {
      target: { value: 'completed_shift' },
    });
    await waitFor(() => {
      expect(mockBaEodList).toHaveBeenCalledWith(
        expect.objectContaining({
          attendanceStatus: 'completed_shift',
          businessDate: '2026-12-06',
          pageToken: null,
        })
      );
    });

    mockBaEodList.mockResolvedValue({
      businessDate: '2026-12-06',
      timeZone: 'Africa/Lusaka',
      closures: [ENDED_CLOSURE],
      nextPageToken: null,
    });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(mockBaEodList).toHaveBeenCalledWith(
        expect.objectContaining({ pageToken: 'page-2' })
      );
    });
    expect(screen.getByText('Ended Shift Agent')).toBeTruthy();
  });
});
