import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseAuth: () => ({ currentUser: { uid: 'owner-1' } }),
  getFirebaseFunctions: () => ({}),
}));

import {
  reloadBusinessStore,
  updateBusinessStore,
} from './businessStoresService';

const storeRow = {
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  storeNumber: '001',
  storeCode: 'CAI',
  cityId: 'city-lusaka',
  cityName: 'Lusaka',
  province: 'Lusaka',
  physicalAddress: '12 Cairo Road',
  status: 'Active',
  boothCount: 1,
  assignedStaffCount: 0,
  assignedDeviceCount: 0,
  version: 1,
  createdAt: null,
};

describe('updateBusinessStore service', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('calls updateBusinessStore with allowlisted payload only', async () => {
    mockCallable.mockResolvedValue({
      data: { store: storeRow, version: 2, created: true },
    });

    const result = await updateBusinessStore({
      storeId: 'TB-STR-000001',
      expectedVersion: 1,
      changes: {
        storeName: 'Cairo Road North',
        cityId: 'city-ndola',
      },
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'updateBusinessStore'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      expectedVersion: 1,
      changes: {
        storeName: 'Cairo Road North',
        cityId: 'city-ndola',
      },
    });
    expect(result.created).toBe(true);
    expect(result.version).toBe(2);
    expect(result.store.version).toBe(2);
  });

  it('rejects empty changes before calling the network', async () => {
    await expect(
      updateBusinessStore({
        storeId: 'TB-STR-000001',
        expectedVersion: 0,
        changes: {},
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('reloads a store from list pages by id', async () => {
    mockCallable.mockResolvedValue({
      data: { stores: [storeRow], nextPageToken: null },
    });
    const found = await reloadBusinessStore('TB-STR-000001');
    expect(found.storeId).toBe('TB-STR-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessStores'
    );
  });
});
