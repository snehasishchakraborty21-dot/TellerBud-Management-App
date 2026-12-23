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
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth: vi.fn(() => ({ currentUser: { uid: 'uid-1' } })),
    mockGetFirebaseFunctions: vi.fn(() => ({ region: 'us-central1' })),
    mockIsFirebaseClientConfigured: vi.fn(() => true),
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
  listAdminBusinessWalletLedger,
  listBusinessAdminWalletLedger,
  listBusinessOwnerWalletLedger,
} from './businessWalletLedgerService';

const PAGE = {
  businessId: 'TB-BIZ-000001',
  walletProvisioningState: 'provisioned',
  ledgerStatus: 'empty',
  historyCompleteness: 'not_established',
  currency: 'ZMW',
  entries: [],
  nextPageToken: null,
};

describe('businessWalletLedgerService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'uid-1' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
    mockCallable.mockResolvedValue({ data: PAGE });
  });

  it('calls listAdminBusinessWalletLedger with the selected Business ID', async () => {
    await listAdminBusinessWalletLedger('TB-BIZ-000001', {
      fromDate: '2026-12-01',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listAdminBusinessWalletLedger'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-000001',
      fromDate: '2026-12-01',
      pageSize: 20,
    });
  });

  it('calls listBusinessOwnerWalletLedger without client Business identifiers', async () => {
    await listBusinessOwnerWalletLedger('TB-BIZ-000001', {
      toDate: '2026-12-21',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessOwnerWalletLedger'
    );
    const payload = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toEqual({ toDate: '2026-12-21', pageSize: 20 });
    expect(payload).not.toHaveProperty('businessId');
    expect(payload).not.toHaveProperty('walletId');
    expect(payload).not.toHaveProperty('userId');
    expect(payload).not.toHaveProperty('actorId');
    expect(payload).not.toHaveProperty('role');
  });

  it('calls listBusinessAdminWalletLedger without client Business identifiers', async () => {
    await listBusinessAdminWalletLedger('TB-BIZ-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminWalletLedger'
    );
    expect(mockCallable.mock.calls[0][0]).toEqual({ pageSize: 20 });
  });
});
