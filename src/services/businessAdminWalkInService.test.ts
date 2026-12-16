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
  getBusinessAdminWalkInRecord,
  listBusinessAdminWalkInRecordsPage,
} from './businessAdminWalkInService';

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

describe('businessAdminWalkInService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with type/date filters and never sends businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { records: [RECORD], nextPageToken: 'next-1' },
    });
    const page = await listBusinessAdminWalkInRecordsPage({
      transactionType: 'deposit',
      fromDate: '2026-12-01',
      toDate: '2026-12-06',
      pageSize: 20,
      pageToken: 'tok',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminWalkInRecords'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'tok',
      transactionType: 'deposit',
      fromDate: '2026-12-01',
      toDate: '2026-12-06',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.records).toHaveLength(1);
    expect(page.nextPageToken).toBe('next-1');
  });

  it('never calls Owner or Super Admin Walk-In callables', async () => {
    mockCallable.mockResolvedValue({ data: { records: [], nextPageToken: null } });
    await listBusinessAdminWalkInRecordsPage();
    mockCallable.mockResolvedValue({ data: { record: RECORD } });
    await getBusinessAdminWalkInRecord('TB-WLK-000001');
    const names = mockHttpsCallable.mock.calls.map((c) => c[1] as string);
    expect(names).toEqual([
      'listBusinessAdminWalkInRecords',
      'getBusinessAdminWalkInRecord',
    ]);
    expect(names.some((n) => n.includes('BusinessOwner'))).toBe(false);
    expect(names.some((n) => n === 'listAdminWalkInRecords')).toBe(false);
    expect(names.some((n) => n === 'getAdminWalkInRecord')).toBe(false);
  });

  it('gets by walkInId only', async () => {
    mockCallable.mockResolvedValue({ data: { record: RECORD } });
    await getBusinessAdminWalkInRecord('TB-WLK-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminWalkInRecord'
    );
    expect(mockCallable).toHaveBeenCalledWith({ walkInId: 'TB-WLK-000001' });
  });

  it('maps foreign get not-found', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Walk-In was not found.',
    });
    await expect(
      getBusinessAdminWalkInRecord('TB-WLK-999999')
    ).rejects.toMatchObject({ kind: 'not_found' });
  });

  it('rejects invalid walkInId before callable', async () => {
    await expect(getBusinessAdminWalkInRecord('bad-id')).rejects.toMatchObject({
      kind: 'invalid_argument',
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
