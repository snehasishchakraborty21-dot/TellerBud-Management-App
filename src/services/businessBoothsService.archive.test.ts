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

import { archiveBusinessBooth } from './businessBoothsService';

const archivedBooth = {
  boothId: 'TB-BTH-000001',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothName: 'Window 1',
  boothNumber: '01',
  status: 'Archived',
  assignedStaffNames: [],
  assignedStaffIds: [],
  assignedDeviceNames: [],
  assignedDeviceIds: [],
  version: 1,
  createdAt: null,
};

describe('archiveBusinessBooth service', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('calls archiveBusinessBooth with ids, expectedVersion, and reason', async () => {
    mockCallable.mockResolvedValue({
      data: {
        booth: archivedBooth,
        version: 1,
        status: 'Archived',
        created: true,
      },
    });
    const result = await archiveBusinessBooth({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      expectedVersion: 0,
      reason: 'Season closed',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'archiveBusinessBooth'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      expectedVersion: 0,
      reason: 'Season closed',
    });
    expect(result.status).toBe('Archived');
  });

  it('rejects empty reason before calling the network', async () => {
    await expect(
      archiveBusinessBooth({
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        expectedVersion: 0,
        reason: '',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
