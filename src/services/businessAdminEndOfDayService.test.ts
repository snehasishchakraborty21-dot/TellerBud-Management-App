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
  getBusinessAdminEndOfDayClosure,
  listBusinessAdminEndOfDayClosuresPage,
} from './businessAdminEndOfDayService';

const CLOSURE = {
  closureId: 'TB-SHF-000001',
  recordKind: 'agent_attendance_shift',
  attendanceStatus: 'completed_shift',
  statusLabel: 'Attendance ended',
  statusDescription: 'Long decorative explanation that must not be kept.',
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
  endedAt: '2026-12-06T14:10:00.000Z',
  durationMs: 30_300_000,
  expectedCash: 5000,
  declaredCash: 4800,
  variance: -200,
  reconciliationStatus: 'pending_review',
};

describe('businessAdminEndOfDayService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
    mockGetFirebaseFunctions.mockReturnValue({ region: 'us-central1' });
  });

  it('lists with the attendance contract and never sends businessId', async () => {
    mockCallable.mockResolvedValue({
      data: {
        businessDate: '2026-12-06',
        timeZone: 'Africa/Lusaka',
        closures: [CLOSURE],
        nextPageToken: 'next-1',
      },
    });
    const page = await listBusinessAdminEndOfDayClosuresPage({
      businessDate: '2026-12-06',
      agentPublicId: 'TB-AGT-000001',
      attendanceStatus: 'completed_shift',
      pageSize: 20,
      pageToken: 'tok',
    });
    expect(mockGetFirebaseFunctions).toHaveBeenCalled();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'listBusinessAdminEndOfDayClosures'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessDate: '2026-12-06',
      agentPublicId: 'TB-AGT-000001',
      attendanceStatus: 'completed_shift',
      pageSize: 20,
      pageToken: 'tok',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('status');
    expect(page.closures).toHaveLength(1);
    expect(page.closures[0]).not.toHaveProperty('expectedCash');
    expect(page.closures[0]).not.toHaveProperty('declaredCash');
    expect(page.closures[0]).not.toHaveProperty('variance');
    expect(page.closures[0]).not.toHaveProperty('reconciliationStatus');
    expect(page.closures[0]).not.toHaveProperty('statusDescription');
    expect(page.nextPageToken).toBe('next-1');
  });

  it('returns an empty page', async () => {
    mockCallable.mockResolvedValue({
      data: {
        businessDate: '2026-12-06',
        timeZone: 'Africa/Lusaka',
        closures: [],
        nextPageToken: null,
      },
    });
    const page = await listBusinessAdminEndOfDayClosuresPage({
      businessDate: '2026-12-06',
    });
    expect(page.closures).toEqual([]);
    expect(page.nextPageToken).toBeNull();
  });

  it('gets one closure by closureId only', async () => {
    mockCallable.mockResolvedValue({ data: { closure: CLOSURE } });
    const result = await getBusinessAdminEndOfDayClosure('TB-SHF-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      { region: 'us-central1' },
      'getBusinessAdminEndOfDayClosure'
    );
    expect(mockCallable).toHaveBeenCalledWith({ closureId: 'TB-SHF-000001' });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(result.closure.closureId).toBe('TB-SHF-000001');
    expect(result.closure.recordKind).toBe('agent_attendance_shift');
  });

  it('maps not-found without retaining a closure', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'End-of-Day record was not found.',
    });
    await expect(
      getBusinessAdminEndOfDayClosure('TB-SHF-999999')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('rejects an invalid agent id before the callable', async () => {
    await expect(
      listBusinessAdminEndOfDayClosuresPage({
        businessDate: '2026-12-06',
        agentPublicId: 'not-an-id',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('rejects an invalid business date before the callable', async () => {
    await expect(
      listBusinessAdminEndOfDayClosuresPage({ businessDate: '2026-02-31' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('surfaces callable failures', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/unavailable',
      message: 'unavailable',
    });
    await expect(
      listBusinessAdminEndOfDayClosuresPage({ businessDate: '2026-12-06' })
    ).rejects.toMatchObject({ kind: 'service_unavailable' });
  });
});
