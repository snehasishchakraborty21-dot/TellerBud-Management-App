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
    currentUser: { uid: 'sa-uid' },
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
  getAdminWalkInRecord,
  listAdminWalkInRecordsPage,
} from './adminWalkInService';

const RECORD = {
  walkInId: 'TB-WLK-000001',
  status: 'recorded',
  activityKind: 'agent_reported_walk_in',
  statusLabel: 'Recorded (Agent-reported activity)',
  statusDescription:
    'Agent-reported Walk-In activity. Not provider-verified completion.',
  transactionType: 'deposit',
  vendorType: 'mno',
  vendorName: 'MTN',
  vendorCode: 'mtn',
  amountNgwee: 10000,
  amount: '100.00',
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

describe('adminWalkInService callable contracts', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'sa-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with required businessId plus filters — never Owner-only payload', async () => {
    mockCallable.mockResolvedValue({
      data: { records: [RECORD], nextPageToken: 'tok-2' },
    });
    const page = await listAdminWalkInRecordsPage({
      businessId: 'TB-BIZ-000001',
      transactionType: 'deposit',
      fromDate: '2026-12-01',
      toDate: '2026-12-06',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminWalkInRecords'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      transactionType: 'deposit',
      fromDate: '2026-12-01',
      toDate: '2026-12-06',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(page.records).toHaveLength(1);
  });

  it('rejects missing/invalid businessId before calling', async () => {
    await expect(
      listAdminWalkInRecordsPage({ businessId: '' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    await expect(
      listAdminWalkInRecordsPage({ businessId: 'BIZ-LUS-001' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets with businessId + walkInId and maps business_not_found', async () => {
    mockCallable.mockResolvedValue({ data: { record: RECORD } });
    const res = await getAdminWalkInRecord({
      businessId: 'TB-BIZ-000001',
      walkInId: 'TB-WLK-000001',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminWalkInRecord'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      walkInId: 'TB-WLK-000001',
    });
    expect(res.record.walkInId).toBe('TB-WLK-000001');

    mockCallable.mockRejectedValue({
      code: 'functions/not-found',
      message: 'Business not found.',
    });
    await expect(
      getAdminWalkInRecord({
        businessId: 'TB-BIZ-009999',
        walkInId: 'TB-WLK-000001',
      })
    ).rejects.toMatchObject({ kind: 'business_not_found' });
  });

  it('clamps pageSize to the Owner max of 50 and rejects ranges over 93 days', async () => {
    mockCallable.mockResolvedValue({
      data: { records: [], nextPageToken: null },
    });
    await listAdminWalkInRecordsPage({
      businessId: 'TB-BIZ-000001',
      pageSize: 99,
    });
    expect(mockCallable).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 50 })
    );

    await expect(
      listAdminWalkInRecordsPage({
        businessId: 'TB-BIZ-000001',
        fromDate: '2026-01-01',
        toDate: '2026-04-10',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });
});
