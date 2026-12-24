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
  getAdminCustomerWalletSummary,
  listAdminCustomerWalletActivity,
  listAdminCustomerWallets,
} from './adminCustomerWalletService';

describe('adminCustomerWalletService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
  });

  it('getAdminCustomerWalletSummary sends only customerId', async () => {
    mockCallable.mockResolvedValue({
      data: {
        customerId: 'uid-cus-001',
        walletProvisioningState: 'not_provisioned',
        wallet: null,
      },
    });
    await getAdminCustomerWalletSummary('uid-cus-001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'getAdminCustomerWalletSummary'
    );
    expect(mockCallable).toHaveBeenCalledWith({ customerId: 'uid-cus-001' });
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /businessId|phone|walletPath|role/
    );
  });

  it('listAdminCustomerWalletActivity sends only customerId, pageSize, and pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: {
        customerId: 'uid-cus-001',
        walletProvisioningState: 'provisioned',
        activityStatus: 'ok',
        includesTestData: false,
        entries: [],
        nextPageToken: null,
      },
    });
    await listAdminCustomerWalletActivity({
      customerId: 'uid-cus-001',
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'listAdminCustomerWalletActivity'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      customerId: 'uid-cus-001',
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /businessId|phone|walletPath|role/
    );
  });

  it('listAdminCustomerWallets sends pageSize and never mixes lookup fields', async () => {
    mockCallable.mockResolvedValue({
      data: {
        customers: [],
        nextPageToken: null,
      },
    });
    await listAdminCustomerWallets({ pageSize: 20, pageToken: 'cursor-a' });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'listAdminCustomerWallets'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'cursor-a',
    });

    mockCallable.mockClear();
    mockCallable.mockResolvedValue({
      data: {
        customers: [],
        nextPageToken: null,
      },
    });
    await listAdminCustomerWallets({ phoneE164: '+260971234567' });
    expect(mockCallable).toHaveBeenCalledWith({
      phoneE164: '+260971234567',
    });
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /pageSize|pageToken|customerId|businessId|walletPath|role/
    );

    mockCallable.mockClear();
    await listAdminCustomerWallets({ customerId: 'uid-cus-001' });
    expect(mockCallable).toHaveBeenCalledWith({ customerId: 'uid-cus-001' });
  });

  it('rejects sending customerId and phoneE164 together', async () => {
    await expect(
      listAdminCustomerWallets({
        customerId: 'uid-cus-001',
        phoneE164: '+260971234567',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('maps duplicate-phone failed-precondition without selecting a customer', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/failed-precondition',
      message: 'Multiple customer records match that phone number.',
    });
    await expect(
      listAdminCustomerWallets({ phoneE164: '+260971234567' })
    ).rejects.toMatchObject({
      kind: 'failed_precondition',
      message: 'This mobile number matches more than one customer record.',
    });
  });

  it('refuses wallet-path customer identifiers', async () => {
    await expect(
      getAdminCustomerWalletSummary('customers/uid-cus-001/wallet/state')
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
