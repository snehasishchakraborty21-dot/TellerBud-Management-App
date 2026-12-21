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
  getBusinessAdminWalletSummary,
  getBusinessOwnerWalletSummary,
  getSharedBusinessWalletSummaryForRole,
} from './sharedBusinessWalletSummaryService';

const BUSINESS_A = {
  walletProvisioningState: 'provisioned',
  wallet: {
    currency: 'ZMW',
    settledBalanceNgwee: 150000,
    heldBalanceNgwee: 20000,
    availableBalanceNgwee: 130000,
  },
};

const BUSINESS_B = {
  walletProvisioningState: 'provisioned',
  wallet: {
    currency: 'ZMW',
    settledBalanceNgwee: 80000,
    heldBalanceNgwee: 5000,
    availableBalanceNgwee: 75000,
  },
};

describe('sharedBusinessWalletSummaryService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'owner-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('calls getBusinessOwnerWalletSummary with an empty payload', async () => {
    mockCallable.mockResolvedValue({ data: BUSINESS_A });
    const res = await getBusinessOwnerWalletSummary();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerWalletSummary'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(Object.keys(mockCallable.mock.calls[0][0])).toEqual([]);
    expect(res.wallet?.availableBalanceNgwee).toBe(130000);
  });

  it('calls getBusinessAdminWalletSummary with an empty payload', async () => {
    mockCallable.mockResolvedValue({ data: BUSINESS_A });
    const res = await getBusinessAdminWalletSummary();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminWalletSummary'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(res.wallet?.availableBalanceNgwee).toBe(130000);
  });

  it('selects the role-specific callable and never sends Business identity', async () => {
    mockCallable.mockResolvedValue({ data: BUSINESS_A });
    await getSharedBusinessWalletSummaryForRole('business_owner');
    await getSharedBusinessWalletSummaryForRole('business_admin');
    const names = mockHttpsCallable.mock.calls.map((call) => call[1]);
    expect(names).toEqual([
      'getBusinessOwnerWalletSummary',
      'getBusinessAdminWalletSummary',
    ]);
    for (const call of mockCallable.mock.calls) {
      expect(call[0]).toEqual({});
      expect(call[0]).not.toHaveProperty('businessId');
    }
    expect(names).not.toContain('getAdminBusinessWalletSummary');
    expect(names).not.toContain('creditBusinessWallet');
  });

  it('returns identical Owner and Admin balances for the same wallet state', async () => {
    mockCallable.mockResolvedValue({ data: BUSINESS_A });
    const owner = await getBusinessOwnerWalletSummary();
    const admin = await getBusinessAdminWalletSummary();
    expect(owner).toEqual(admin);
  });

  it('keeps different Business balances isolated by the backend response', async () => {
    mockCallable.mockResolvedValueOnce({ data: BUSINESS_A });
    mockCallable.mockResolvedValueOnce({ data: BUSINESS_B });
    const first = await getBusinessOwnerWalletSummary();
    const second = await getBusinessOwnerWalletSummary();
    expect(first.wallet?.availableBalanceNgwee).toBe(130000);
    expect(second.wallet?.availableBalanceNgwee).toBe(75000);
  });

  it('rejects malformed callable responses', async () => {
    mockCallable.mockResolvedValue({
      data: {
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalanceNgwee: '150000',
          heldBalanceNgwee: 0,
          availableBalanceNgwee: 150000,
        },
      },
    });
    await expect(getBusinessOwnerWalletSummary()).rejects.toMatchObject({
      kind: 'service_unavailable',
    });
  });
});
