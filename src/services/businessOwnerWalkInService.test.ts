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
    currentUser: { uid: 'owner-uid' },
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
  getBusinessOwnerWalkInRecord,
  listBusinessOwnerWalkInRecordsPage,
} from './businessOwnerWalkInService';

const RECORD = {
  walkInId: 'TB-WLK-000001',
  status: 'recorded',
  activityKind: 'agent_reported_walk_in',
  statusLabel: 'Recorded (Agent-reported activity)',
  statusDescription:
    'Agent-reported Walk-In activity. Not provider-verified completion.',
  transactionType: 'withdrawal',
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
  amountNgwee: 25000,
  amount: '250.00',
  currency: 'ZMW',
  publicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothId: 'TB-BTH-000001',
  boothName: 'Counter 1',
  servicePointName: null,
  recordedAt: '2026-12-06T10:00:00.000Z',
  providerVerificationStatus: 'unverified',
  providerConfirmedAt: null,
};

describe('businessOwnerWalkInService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with type/date filters and pageToken — never businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { records: [RECORD], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessOwnerWalkInRecordsPage({
      transactionType: 'withdrawal',
      fromDate: '2026-12-01',
      toDate: '2026-12-06',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerWalkInRecords'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      transactionType: 'withdrawal',
      fromDate: '2026-12-01',
      toDate: '2026-12-06',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.records).toHaveLength(1);
  });

  it('rejects unsupported type/date filters client-side', async () => {
    await expect(
      listBusinessOwnerWalkInRecordsPage({
        transactionType: 'liquidity' as never,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      listBusinessOwnerWalkInRecordsPage({ fromDate: '06-12-2026' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets by walkInId only and maps not-found', async () => {
    mockCallable.mockResolvedValue({ data: { record: RECORD } });
    const res = await getBusinessOwnerWalkInRecord('TB-WLK-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerWalkInRecord'
    );
    expect(mockCallable).toHaveBeenCalledWith({ walkInId: 'TB-WLK-000001' });
    expect(res.record.walkInId).toBe('TB-WLK-000001');

    mockCallable.mockRejectedValue({ code: 'functions/not-found' });
    await expect(getBusinessOwnerWalkInRecord('TB-WLK-009999')).rejects.toMatchObject(
      { kind: 'not_found' }
    );
  });
});
