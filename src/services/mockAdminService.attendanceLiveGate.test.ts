import { describe, expect, it, vi } from 'vitest';
import { adminService } from './mockAdminService';
import { LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE } from '../auth/liveOwnerSession';
import {
  exportAttendanceToCsv,
  exportEndOfDayToCsv,
} from '../utils/attendanceExport';

const firebaseBa = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
};

const firebaseOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};

const localBa = {
  role: 'business_admin' as const,
  authSource: 'local' as const,
};

describe('mockAdminService Attendance / EOD live gate', () => {
  it('returns empty attendance/EOD for live Firebase BA', async () => {
    const list = await adminService.getAttendanceRecords(
      { status: 'ALL', assignment: 'ALL' },
      'TB-BIZ-009901',
      firebaseBa
    );
    expect(list.items).toEqual([]);
    expect(list.total).toBe(0);
    expect(list.metrics.totalAgents).toBe(0);

    const detail = await adminService.getAttendanceRecordById(
      'AGT-LUS-001',
      'TB-BIZ-009901',
      firebaseBa
    );
    expect(detail).toBeNull();

    const metrics = await adminService.getAttendanceMetrics(
      'TB-BIZ-009901',
      undefined,
      undefined,
      firebaseBa
    );
    expect(metrics.checkedIn).toBe(0);

    const eod = await adminService.getEndOfDayRecords(
      { status: 'ALL', availability: 'ALL' },
      'TB-BIZ-009901',
      firebaseBa
    );
    expect(eod.items).toEqual([]);
    expect(eod.metrics.reconciled).toBe(0);

    const eodDetail = await adminService.getEndOfDayRecordByReference(
      'TB-EOD-801',
      'TB-BIZ-009901',
      firebaseBa
    );
    expect(eodDetail).toBeNull();

    const eodMetrics = await adminService.getEndOfDayMetrics(
      'TB-BIZ-009901',
      undefined,
      undefined,
      firebaseBa
    );
    expect(eodMetrics.pendingReview).toBe(0);
  });

  it('returns empty attendance/EOD for live Firebase Owner mock reads', async () => {
    const list = await adminService.getAttendanceRecords(
      { status: 'ALL', assignment: 'ALL' },
      'TB-BIZ-009901',
      firebaseOwner
    );
    expect(list.items).toEqual([]);
    const eod = await adminService.getEndOfDayRecords(
      { status: 'ALL', availability: 'ALL' },
      'TB-BIZ-009901',
      firebaseOwner
    );
    expect(eod.items).toEqual([]);
  });

  it('blocks checkInAgent for live Firebase BA', async () => {
    const blocked = await adminService.checkInAgent(
      'AGT-LUS-001',
      '09:00 AM',
      firebaseBa
    );
    expect(blocked).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
  });

  it('no-ops CSV export for live Firebase BA', () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectURL,
    });

    exportAttendanceToCsv(
      [
        {
          id: 'att-1',
          agentId: 'AGT-1',
          agentName: 'Demo',
          agentPhone: '097',
          avatarInitials: 'D',
          businessId: 'BIZ',
          businessName: 'Demo',
          businessCentre: 'Booth',
          date: '08-12-2026',
          status: 'Checked In',
          assignment: 'None',
          lastActive: 'Now',
          timeline: [],
        },
      ],
      '08-12-2026',
      '08-12-2026',
      firebaseBa
    );
    exportEndOfDayToCsv([], undefined, undefined, firebaseBa);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('preserves demo Attendance/EOD for local BA', async () => {
    const list = await adminService.getAttendanceRecords(
      { status: 'ALL', assignment: 'ALL' },
      'BIZ-LUS-001',
      localBa
    );
    expect(list.items.length).toBeGreaterThan(0);

    const eod = await adminService.getEndOfDayRecords(
      { status: 'ALL', availability: 'ALL' },
      'BIZ-LUS-001',
      localBa
    );
    expect(eod.items.length).toBeGreaterThan(0);
  });
});
