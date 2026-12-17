import { describe, expect, it } from 'vitest';
import {
  LIVE_BA_ATTENDANCE_HONESTY_NOTICE,
  LIVE_BA_EOD_UNAVAILABLE_NOTICE,
  mapBusinessAdminAgentWorkShiftError,
  parseBusinessAdminAgentWorkShiftView,
  parseGetBusinessAdminAgentWorkShiftResponse,
  parseListBusinessAdminAgentWorkShiftsResponse,
} from './businessAdminAgentWorkShift';
import {
  AGENT_WORK_SHIFT_STATUS_COMPLETED,
  AGENT_WORK_SHIFT_STATUS_OPEN,
} from '../types/businessAdminAgentWorkShift';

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

describe('businessAdminAgentWorkShift auth parsers', () => {
  it('parses open and completed BA shift views', () => {
    const open = parseBusinessAdminAgentWorkShiftView(OPEN_SHIFT);
    const completed = parseBusinessAdminAgentWorkShiftView(COMPLETED_SHIFT);
    expect(open?.status).toBe(AGENT_WORK_SHIFT_STATUS_OPEN);
    expect(completed?.status).toBe(AGENT_WORK_SHIFT_STATUS_COMPLETED);
    expect(open?.publicAgentId).toBe('TB-AGT-000001');
  });

  it('rejects money-like or invalid payloads', () => {
    expect(
      parseBusinessAdminAgentWorkShiftView({
        ...OPEN_SHIFT,
        expectedCash: 100,
        status: 'Reconciled',
      })
    ).toBeNull();
    expect(
      parseBusinessAdminAgentWorkShiftView({
        ...OPEN_SHIFT,
        endedAt: '2026-12-06T14:10:00.000Z',
      })
    ).toBeNull();
  });

  it('parses list/get envelopes with BA-named errors on invalid list', () => {
    const list = parseListBusinessAdminAgentWorkShiftsResponse({
      shifts: [OPEN_SHIFT, COMPLETED_SHIFT],
      nextPageToken: 'tok-2',
    });
    expect(list.shifts).toHaveLength(2);
    expect(list.nextPageToken).toBe('tok-2');

    const get = parseGetBusinessAdminAgentWorkShiftResponse({
      shift: COMPLETED_SHIFT,
    });
    expect(get.shift.shiftId).toBe('TB-SHF-000002');

    expect(() =>
      parseListBusinessAdminAgentWorkShiftsResponse({ shifts: 'nope' })
    ).toThrow(
      expect.objectContaining({
        kind: 'invalid_argument',
        message: 'Invalid listBusinessAdminAgentWorkShifts response.',
      })
    );
  });

  it('maps cross-business not-found errors for BA', () => {
    const mapped = mapBusinessAdminAgentWorkShiftError({
      code: 'functions/not-found',
      message: 'Work shift was not found.',
    });
    expect(mapped.kind).toBe('not_found');
    expect(mapped.message).toMatch(/Business Admin/i);
  });

  it('states open ≠ presence and ended ≠ financial EOD', () => {
    expect(LIVE_BA_ATTENDANCE_HONESTY_NOTICE).toMatch(/not online presence/i);
    expect(LIVE_BA_ATTENDANCE_HONESTY_NOTICE).toMatch(
      /not financial reconciliation/i
    );
    expect(LIVE_BA_EOD_UNAVAILABLE_NOTICE).toMatch(
      /Cash reconciliation is unavailable until the declaration contract exists/i
    );
  });
});
