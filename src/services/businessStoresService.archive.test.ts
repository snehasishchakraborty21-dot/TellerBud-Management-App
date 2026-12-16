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

import { archiveBusinessStore } from './businessStoresService';

const archivedStore = {
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  storeNumber: '001',
  storeCode: 'CAI',
  cityId: 'city-lusaka',
  cityName: 'Lusaka',
  province: 'Lusaka',
  physicalAddress: '12 Cairo Road',
  status: 'Archived',
  boothCount: 0,
  assignedStaffCount: 0,
  assignedDeviceCount: 0,
  version: 2,
  createdAt: null,
};

describe('archiveBusinessStore service', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('calls archiveBusinessStore with storeId, expectedVersion, and reason', async () => {
    mockCallable.mockResolvedValue({
      data: {
        store: archivedStore,
        version: 2,
        status: 'Archived',
        created: true,
      },
    });
    const result = await archiveBusinessStore({
      storeId: 'TB-STR-000001',
      expectedVersion: 1,
      reason: 'Closed location',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'archiveBusinessStore'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      expectedVersion: 1,
      reason: 'Closed location',
    });
    expect(result.status).toBe('Archived');
    expect(result.version).toBe(2);
  });

  it('rejects empty reason before calling the network', async () => {
    await expect(
      archiveBusinessStore({
        storeId: 'TB-STR-000001',
        expectedVersion: 0,
        reason: '   ',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
