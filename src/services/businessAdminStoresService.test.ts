import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCallable, mockHttpsCallable, mockGetFirebaseAuth } = vi.hoisted(
  () => {
    const mockCallable = vi.fn();
    return {
      mockCallable,
      mockHttpsCallable: vi.fn(
        (_functions: unknown, _name: string) => mockCallable
      ),
      mockGetFirebaseAuth: vi.fn(() => ({ currentUser: { uid: 'ba-uid' } })),
    };
  }
);

vi.mock('firebase/functions', () => ({ httpsCallable: mockHttpsCallable }));
vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  isFirebaseClientConfigured: () => true,
}));

import {
  getBusinessAdminStore,
  listBusinessAdminStoresPage,
} from './businessAdminStoresService';

describe('businessAdminStoresService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('lists/gets BA store callables only without businessId', async () => {
    mockCallable.mockResolvedValue({
      data: {
        stores: [
          {
            storeId: 'TB-STR-000001',
            storeName: 'Cairo Road',
            status: 'Active',
            assignedDeviceCount: 2,
            version: 0,
          },
        ],
        nextPageToken: null,
      },
    });
    const listed = await listBusinessAdminStoresPage({ status: 'Active' });
    expect(listed.stores[0].version).toBe(0);
    mockCallable.mockResolvedValue({
      data: {
        store: {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          status: 'Active',
          version: 4,
        },
      },
    });
    const got = await getBusinessAdminStore('TB-STR-000001');
    expect(got.store.version).toBe(4);
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).toEqual([
      'listBusinessAdminStores',
      'getBusinessAdminStore',
    ]);
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('sends Active, Inactive, and Archived store status filters exactly', async () => {
    mockCallable.mockResolvedValue({
      data: { stores: [], nextPageToken: null },
    });
    for (const status of ['Active', 'Inactive', 'Archived'] as const) {
      await listBusinessAdminStoresPage({ status });
    }
    expect(mockCallable.mock.calls.map((call) => call[0].status)).toEqual([
      'Active',
      'Inactive',
      'Archived',
    ]);
    expect(
      mockCallable.mock.calls.some((call) => call[0].status === 'Suspended')
    ).toBe(false);
  });

  it('omits store rows whose status is missing or unknown', async () => {
    mockCallable.mockResolvedValue({
      data: {
        stores: [
          {
            storeId: 'TB-STR-000001',
            storeName: 'Cairo Road',
            status: 'Active',
            version: 0,
          },
          {
            storeId: 'TB-STR-000002',
            storeName: 'Missing Status Store',
            version: 0,
          },
          {
            storeId: 'TB-STR-000003',
            storeName: 'Unknown Status Store',
            status: 'Suspended',
            version: 0,
          },
        ],
        nextPageToken: null,
      },
    });
    const listed = await listBusinessAdminStoresPage();
    expect(listed.stores.map((store) => store.storeName)).toEqual(['Cairo Road']);
    expect(listed.stores[0].status).toBe('Active');
  });

  it('fails getBusinessAdminStore when status is missing', async () => {
    mockCallable.mockResolvedValue({
      data: {
        store: {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          version: 1,
        },
      },
    });
    await expect(getBusinessAdminStore('TB-STR-000001')).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminStore response.',
    });
  });

  it('rejects Suspended store status before the callable', async () => {
    await expect(
      listBusinessAdminStoresPage({
        status: 'Suspended' as 'Active',
      })
    ).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'status must be Active, Inactive, or Archived.',
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
