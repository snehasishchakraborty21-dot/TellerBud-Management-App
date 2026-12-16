import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'ba-uid' },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  const mockIsFirebaseClientConfigured = vi.fn(() => true);
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  getBusinessAdminAgentWorkShift,
  listAllBusinessAdminAgentWorkShifts,
  listBusinessAdminAgentWorkShiftsPage,
} from './businessAdminAgentWorkShiftService';

const SHIFT = {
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

describe('businessAdminAgentWorkShiftService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with AND filters and never sends businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { shifts: [SHIFT], nextPageToken: 'next-1' },
    });
    const page = await listBusinessAdminAgentWorkShiftsPage({
      businessDate: '2026-12-06',
      agentPublicId: 'TB-AGT-000001',
      status: 'open_shift',
      pageSize: 20,
      pageToken: 'tok',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminAgentWorkShifts'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'tok',
      businessDate: '2026-12-06',
      agentPublicId: 'TB-AGT-000001',
      status: 'open_shift',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.shifts).toHaveLength(1);
    expect(page.nextPageToken).toBe('next-1');
  });

  it('never calls Owner work-shift callables', async () => {
    mockCallable.mockResolvedValue({ data: { shifts: [], nextPageToken: null } });
    await listBusinessAdminAgentWorkShiftsPage();
    mockCallable.mockResolvedValue({ data: { shift: SHIFT } });
    await getBusinessAdminAgentWorkShift('TB-SHF-000001');
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).toEqual([
      'listBusinessAdminAgentWorkShifts',
      'getBusinessAdminAgentWorkShift',
    ]);
    expect(names.join(',')).not.toMatch(/BusinessOwner/);
  });

  it('gets by shiftId only', async () => {
    mockCallable.mockResolvedValue({ data: { shift: SHIFT } });
    await getBusinessAdminAgentWorkShift('TB-SHF-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminAgentWorkShift'
    );
    expect(mockCallable).toHaveBeenCalledWith({ shiftId: 'TB-SHF-000001' });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('walks all pages only for listAll complete counts', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: { shifts: [SHIFT], nextPageToken: 'p2' },
      })
      .mockResolvedValueOnce({
        data: {
          shifts: [{ ...SHIFT, shiftId: 'TB-SHF-000002' }],
          nextPageToken: null,
        },
      });
    const all = await listAllBusinessAdminAgentWorkShifts({
      businessDate: '2026-12-06',
    });
    expect(all).toHaveLength(2);
    expect(mockCallable).toHaveBeenCalledTimes(2);
  });

  it('maps cross-business get not-found', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Work shift was not found.',
    });
    await expect(
      getBusinessAdminAgentWorkShift('TB-SHF-999999')
    ).rejects.toMatchObject({
      kind: 'not_found',
    });
  });

  it('rejects invalid agentPublicId before callable', async () => {
    await expect(
      listBusinessAdminAgentWorkShiftsPage({
        agentPublicId: 'not-an-id',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
