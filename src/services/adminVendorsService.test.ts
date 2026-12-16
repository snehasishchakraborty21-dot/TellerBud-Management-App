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
  getAdminVendor,
  getAdminVendorEligibility,
  listAdminVendorsPage,
} from './adminVendorsService';

const vendor = {
  vendorCode: 'MTN-ZM',
  vendorName: 'MTN',
  vendorType: 'mno',
  catalogSource: 'CASH_PICKUP_VENDORS',
};

const eligibility = {
  vendorCode: 'MTN-ZM',
  vendor,
  platformCatalog: {
    status: 'eligible',
    reason: null,
    vendorType: 'mno',
    vendorName: 'MTN',
  },
  businessApprovedProvider: {
    status: 'unavailable',
    reason: 'businessId is required.',
    businessId: null,
    approved: null,
  },
  walkInPurchaseOperationalRule: {
    status: 'eligible',
    reason: null,
    source: 'agent_walk_in_create.resolveWalkInVendor',
  },
  platformServiceMatrix: {
    status: 'unavailable',
    reason: 'No matrix.',
  },
  supportedTransactionUsesCatalog: {
    status: 'unavailable',
    reason: 'No uses field.',
  },
};

describe('adminVendorsService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
  });

  it('listAdminVendorsPage sends only pageSize/pageToken', async () => {
    mockCallable.mockResolvedValue({
      data: { vendors: [vendor], nextPageToken: 'next-1' },
    });
    const page = await listAdminVendorsPage({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'listAdminVendors');
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(page.nextPageToken).toBe('next-1');
    expect(page.vendors[0].vendorCode).toBe('MTN-ZM');
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /businessId|role|status|search|TB-VND/
    );
  });

  it('getAdminVendor sends only vendorCode', async () => {
    mockCallable.mockResolvedValue({ data: { vendor } });
    const result = await getAdminVendor('MTN-ZM');
    expect(mockHttpsCallable).toHaveBeenCalledWith({}, 'getAdminVendor');
    expect(mockCallable).toHaveBeenCalledWith({ vendorCode: 'MTN-ZM' });
    expect(result.vendor.catalogSource).toBe('CASH_PICKUP_VENDORS');
  });

  it('getAdminVendorEligibility omits businessId when unset and never writes approvals', async () => {
    mockCallable.mockResolvedValue({ data: { eligibility } });
    await getAdminVendorEligibility({ vendorCode: 'MTN-ZM' });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'getAdminVendorEligibility'
    );
    expect(mockCallable).toHaveBeenCalledWith({ vendorCode: 'MTN-ZM' });
    expect(JSON.stringify(mockHttpsCallable.mock.calls)).not.toMatch(
      /setBusinessCashPickupProviderApprovals/
    );

    mockCallable.mockResolvedValue({
      data: {
        eligibility: {
          ...eligibility,
          businessApprovedProvider: {
            status: 'ineligible',
            reason: 'not approved',
            businessId: 'TB-BIZ-940001',
            approved: false,
          },
        },
      },
    });
    await getAdminVendorEligibility({
      vendorCode: 'MTN-ZM',
      businessId: 'TB-BIZ-940001',
    });
    expect(mockCallable).toHaveBeenLastCalledWith({
      vendorCode: 'MTN-ZM',
      businessId: 'TB-BIZ-940001',
    });
  });

  it('refuses invalid businessId and missing auth', async () => {
    await expect(
      getAdminVendorEligibility({
        vendorCode: 'MTN-ZM',
        businessId: 'bad',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();

    mockCurrentUser.mockReturnValue(null as unknown as { uid: string });
    await expect(listAdminVendorsPage()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
  });
});
