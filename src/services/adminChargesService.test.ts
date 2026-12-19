import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'sa-1' }));
const readsEnabled = vi.hoisted(() => ({ current: true }));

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

vi.mock('../config/liveAdminChargesReads', () => ({
  areLiveAdminChargesReadsEnabled: () => readsEnabled.current,
  LIVE_ADMIN_CHARGES_READS_DEPLOYED: false,
}));

import { getAdminCharge, listAdminCharges } from './adminChargesService';

const dimensions = {
  reservationCharges: {
    status: 'available',
    source: 'customers/{customerId}/requests/{requestId}',
    reason: 'stored',
  },
  platformRevenue: { status: 'unavailable', reason: 'n/a' },
  tellerBudCharges: { status: 'unavailable', reason: 'n/a' },
  businessRevenue: { status: 'unavailable', reason: 'n/a' },
  commissions: { status: 'unavailable', reason: 'n/a' },
  settlements: { status: 'unavailable', reason: 'n/a' },
  payouts: { status: 'unavailable', reason: 'n/a' },
  walkInFees: { status: 'not_applicable', reason: 'n/a' },
  cashPickupTransactionFees: { status: 'not_applicable', reason: 'n/a' },
  postCaptureRefunds: { status: 'unavailable', reason: 'n/a' },
  kpiTotals: { status: 'unavailable', reason: 'n/a' },
  businessDate: { status: 'unavailable', reason: 'n/a' },
};

describe('adminChargesService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
    readsEnabled.current = true;
  });

  it('listAdminCharges sends only status, pageSize, and pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: {
        contract: 'reservation_charges_v1',
        charges: [],
        nextPageToken: null,
        dimensions,
      },
    });
    await listAdminCharges({
      status: 'completed',
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'listAdminCharges');
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      status: 'completed',
      pageToken: 'cursor-a',
    });
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /businessId|customerId|chargeId|role/
    );
  });

  it('getAdminCharge sends only chargeId', async () => {
    mockCallable.mockResolvedValue({
      data: {
        contract: 'reservation_charges_v1',
        charge: {
          chargeId: 'TB-REQ-CHG010',
          chargeType: 'reservation_fee',
          service: 'cashPickup',
          currency: 'ZMW',
          currencyState: 'stored',
          reservationFee: '500.00',
          reservationFeeState: 'stored',
          principalAmount: null,
          principalAmountState: 'missing',
          principalAmountNote: '',
          requestStatus: 'awaiting_agent',
          holdState: 'held',
          holdAmount: '500.00',
          holdAmountState: 'stored',
          chargeOutcome: 'held',
          chargeOutcomeNote: '',
          capturedAmount: null,
          capturedAmountState: 'not_captured',
          releasedAmount: null,
          releasedAmountState: 'not_released',
          customerId: 'customer-charges-a',
          businessId: null,
          businessName: null,
          businessState: 'unassigned',
          agreedAt: null,
          capturedAt: null,
          releasedAt: null,
          businessDate: null,
          agentVisibleShare: null,
          agentVisibleShareState: 'missing',
          agentVisibleShareNote: 'not paid earnings',
          transactionType: 'withdrawal',
          feeBreakdown: null,
          feeBreakdownState: 'missing',
        },
        dimensions,
      },
    });
    await getAdminCharge('TB-REQ-CHG010');
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'getAdminCharge');
    expect(mockCallable).toHaveBeenCalledWith({ chargeId: 'TB-REQ-CHG010' });
  });

  it('does not call undeployed charge reads when the production gate is off', async () => {
    readsEnabled.current = false;
    await expect(listAdminCharges()).rejects.toMatchObject({
      kind: 'service_unavailable',
    });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
