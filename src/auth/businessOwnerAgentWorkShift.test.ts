import { describe, expect, it } from 'vitest';
import {
  formatOwnerWorkShiftAttendanceTime,
  formatOwnerWorkShiftStoreBoothSnapshot,
  mapBusinessOwnerAgentWorkShiftError,
  ownerWorkShiftStatusLabel,
  parseBusinessOwnerAgentWorkShiftView,
  parseGetBusinessOwnerAgentWorkShiftResponse,
  parseListBusinessOwnerAgentWorkShiftsResponse,
  summarizeLiveAttendanceShifts,
} from './businessOwnerAgentWorkShift';
import {
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
  OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED,
  OWNER_WORK_SHIFT_STATUS_LABEL_OPEN,
} from '../types/businessOwnerAgentWorkShift';

const OPEN_SHIFT = {
  shiftId: 'TB-SHF-000001',
  status: 'open_shift',
  attendanceKind: 'agent_attendance_shift',
  statusLabel: 'Attendance open',
  statusDescription: 'Agent-started attendance shift.',
  businessId: 'TB-BIZ-009901',
  businessDate: '2026-12-06',
  timeZone: 'Africa/Lusaka',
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
  status: 'completed_shift',
  statusLabel: 'Attendance ended',
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
};

describe('businessOwnerAgentWorkShift auth parsers', () => {
  it('parses open and completed owner shift views', () => {
    const open = parseBusinessOwnerAgentWorkShiftView(OPEN_SHIFT);
    const completed = parseBusinessOwnerAgentWorkShiftView(COMPLETED_SHIFT);
    expect(open?.status).toBe(AGENT_WORK_SHIFT_STATUS_OPEN);
    expect(completed?.status).toBe(AGENT_WORK_SHIFT_STATUS_COMPLETED);
    expect(ownerWorkShiftStatusLabel(open!.status)).toBe(
      OWNER_WORK_SHIFT_STATUS_LABEL_OPEN
    );
    expect(ownerWorkShiftStatusLabel(completed!.status)).toBe(
      OWNER_WORK_SHIFT_STATUS_LABEL_COMPLETED
    );
  });

  it('rejects money-like or invalid payloads', () => {
    expect(
      parseBusinessOwnerAgentWorkShiftView({
        ...OPEN_SHIFT,
        expectedCash: 100,
        status: 'Reconciled',
      })
    ).toBeNull();
    expect(
      parseBusinessOwnerAgentWorkShiftView({
        ...OPEN_SHIFT,
        endedAt: '2026-12-06T14:10:00.000Z',
      })
    ).toBeNull();
  });

  it('parses list/get envelopes', () => {
    const list = parseListBusinessOwnerAgentWorkShiftsResponse({
      shifts: [OPEN_SHIFT, COMPLETED_SHIFT],
      nextPageToken: 'tok-2',
    });
    expect(list.shifts).toHaveLength(2);
    expect(list.nextPageToken).toBe('tok-2');

    const get = parseGetBusinessOwnerAgentWorkShiftResponse({
      shift: COMPLETED_SHIFT,
    });
    expect(get.shift.shiftId).toBe('TB-SHF-000002');
  });

  it('maps cross-business not-found errors', () => {
    const mapped = mapBusinessOwnerAgentWorkShiftError({
      code: 'functions/not-found',
      message: 'Work shift was not found.',
    });
    expect(mapped.kind).toBe('not_found');
    expect(mapped.message).toMatch(/not found/i);
  });

  it('formats attendance time and store/booth snapshot without cash fields', () => {
    expect(
      formatOwnerWorkShiftAttendanceTime(null, AGENT_WORK_SHIFT_STATUS_OPEN)
    ).toBe('In progress');
    expect(
      formatOwnerWorkShiftAttendanceTime(
        30_300_000,
        AGENT_WORK_SHIFT_STATUS_COMPLETED
      )
    ).toBe('8 hrs 25 min');
    expect(
      formatOwnerWorkShiftStoreBoothSnapshot(
        parseBusinessOwnerAgentWorkShiftView(OPEN_SHIFT)!
      )
    ).toBe('Cairo Road · Booth A');
  });

  it('summarizes complete metrics for KPI cards', () => {
    const summary = summarizeLiveAttendanceShifts([
      parseBusinessOwnerAgentWorkShiftView(OPEN_SHIFT)!,
      parseBusinessOwnerAgentWorkShiftView(COMPLETED_SHIFT)!,
      parseBusinessOwnerAgentWorkShiftView({
        ...COMPLETED_SHIFT,
        shiftId: 'TB-SHF-000003',
      })!,
    ]);
    expect(summary).toEqual({
      totalShifts: 3,
      attendanceOpen: 1,
      attendanceEnded: 2,
    });
  });
});
