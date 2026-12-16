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

import {
  getAdminServiceMode,
  listAdminServiceModesPage,
} from './adminServiceModesService';

const listRow = {
  serviceCode: 'cashPickup',
  displayName: 'Cash Pickup',
  catalogSource: 'PHASE1_SERVICE_MODES',
  modeDefinitionSource: 'server_owned_code',
  initiatorRoles: ['customer', 'agent'],
  customerCanInitiate: true,
  agentCanInitiate: false,
  businessOwnerParticipates: false,
  scheduling: 'now_or_later',
  requestOrTransactionTypes: {
    status: 'defined',
    values: ['deposit', 'withdrawal', 'purchase'],
    reason: null,
  },
  outcomeKind: 'request_requiring_completion',
  outcomeNotes: 'Customer completion settles the hold.',
  reservationFee: {
    status: 'configured',
    source: 'config/reservationFees + reservation_fee_calculator.ts',
    reason: 'Live rates loaded on get.',
  },
  durableIdentifiers: 'customers/{uid}/requests/{requestId}',
};

const detail = {
  ...listRow,
  primaryModules: ['customer_request_confirm.ts'],
  reservationFee: {
    status: 'configured',
    source: 'config/reservationFees',
    reason: null,
  },
  reservationFeeDetails: {
    status: 'configured',
    source: 'config/reservationFees',
    reason: null,
    currency: 'ZMW',
    percentageRatePercent: 1.2,
    timeRatePerMinuteZmw: 0.1,
    flatComponentZmw: 20,
    agentVisibleSharePercent: 40,
    formulaSummary: 'formula',
    walletHoldRule: 'hold rule',
  },
};

describe('adminServiceModesService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
  });

  it('listAdminServiceModesPage sends only pageSize/pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: { serviceModes: [listRow], nextPageToken: 'next-1' },
    });
    const page = await listAdminServiceModesPage({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'listAdminServiceModes'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(page.nextPageToken).toBe('next-1');
    expect(page.serviceModes[0].serviceCode).toBe('cashPickup');
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /TB-SVC|status|role|search|feeEdit/
    );
  });

  it('getAdminServiceMode sends only serviceCode', async () => {
    mockCallable.mockResolvedValue({ data: { serviceMode: detail } });
    const result = await getAdminServiceMode('cashPickup');
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'getAdminServiceMode');
    expect(mockCallable).toHaveBeenCalledWith({ serviceCode: 'cashPickup' });
    expect(result.serviceMode.reservationFeeDetails.status).toBe('configured');
  });

  it('refuses when Firebase Auth session is missing', async () => {
    mockCurrentUser.mockReturnValue(null as unknown as { uid: string });
    await expect(listAdminServiceModesPage()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
