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
  reloadBusinessBooth,
  updateBusinessBooth,
} from './businessBoothsService';

const boothRow = {
  boothId: 'TB-BTH-000001',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothName: 'Window 1',
  boothNumber: '01',
  status: 'Active',
  assignedStaffNames: [],
  assignedStaffIds: [],
  assignedDeviceNames: [],
  assignedDeviceIds: [],
  version: 0,
  createdAt: null,
};

describe('updateBusinessBooth service', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('calls updateBusinessBooth with boothName-only changes', async () => {
    mockCallable.mockResolvedValue({
      data: { booth: boothRow, version: 1, created: true },
    });

    const result = await updateBusinessBooth({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      expectedVersion: 0,
      changes: { boothName: 'Window 2' },
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'updateBusinessBooth'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      expectedVersion: 0,
      changes: { boothName: 'Window 2' },
    });
    expect(result.created).toBe(true);
    expect(result.version).toBe(1);
  });

  it('rejects empty changes before calling the network', async () => {
    await expect(
      updateBusinessBooth({
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        expectedVersion: 0,
        changes: {},
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('reloads a booth from list pages by storeId + boothId', async () => {
    mockCallable.mockResolvedValue({
      data: { booths: [boothRow], nextPageToken: null },
    });
    const found = await reloadBusinessBooth({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
    });
    expect(found.boothId).toBe('TB-BTH-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessBooths'
    );
  });
});
