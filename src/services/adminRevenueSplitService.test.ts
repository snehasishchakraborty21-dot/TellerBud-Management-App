import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'sa-1' }));

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({
    get currentUser() {
      return mockCurrentUser();
    },
  }),
}));

import { getAdminRevenueSplitSettings } from './adminRevenueSplitService';

const configured = {
  revenueSplit: {
    configSource: 'config/reservationFees',
    configStatus: 'configured',
    configReason: null,
    currency: 'ZMW',
    applicableService: 'cashPickup',
    cashPickupFeeShare: {
      status: 'configured',
      reason: null,
      agentVisibleSharePercent: 40,
      semantic: 'display_only_share_of_reservation_fee',
      notes: 'display-only share notes',
      feeRateContext: {
        percentageRatePercent: 1.2,
        timeRatePerMinuteZmw: 0.1,
        flatComponentZmw: 20,
      },
      formulaSummary: 'formula',
    },
    platformBusinessOwnerSplit: {
      status: 'unavailable',
      reason: 'no platform split',
      tellerBudSharePercent: null,
      businessOwnerSharePercent: null,
    },
    versionHistory: { status: 'unavailable', reason: 'no history' },
    scheduledChanges: { status: 'unavailable', reason: 'no schedule' },
    ledgerPayoutSettlement: { status: 'unavailable', reason: 'no ledger' },
    businessWalletFeeCredit: { status: 'unavailable', reason: 'no credit' },
  },
};

describe('adminRevenueSplitService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
  });

  it('calls getAdminRevenueSplitSettings with empty payload only', async () => {
    mockCallable.mockResolvedValue({ data: configured });
    const result = await getAdminRevenueSplitSettings();
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'getAdminRevenueSplitSettings'
    );
    expect(mockCallable).toHaveBeenCalledWith({});
    expect(result.revenueSplit.configStatus).toBe('configured');
    expect(result.revenueSplit.cashPickupFeeShare.agentVisibleSharePercent).toBe(
      40
    );
  });

  it('maps unauthenticated when Firebase user is missing', async () => {
    mockCurrentUser.mockReturnValue(null);
    await expect(getAdminRevenueSplitSettings()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
