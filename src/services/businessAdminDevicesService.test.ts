import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockGetFirebaseFunctions,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  const mockGetFirebaseAuth = vi.fn(() => ({
    currentUser: { uid: 'ba-uid' },
  }));
  const mockGetFirebaseFunctions = vi.fn(() => ({ region: 'us-central1' }));
  const mockIsFirebaseClientConfigured = vi.fn(() => true);
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth,
    mockGetFirebaseFunctions,
    mockIsFirebaseClientConfigured,
  };
});

vi.mock('firebase/functions', () => ({
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => mockGetFirebaseFunctions(),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  getBusinessAdminDevice,
  listBusinessAdminDevicesPage,
} from './businessAdminDevicesService';

const ROW = {
  deviceId: 'TB-DEV-000001',
  deviceName: 'Cairo POS 1',
  deviceModel: 'Sunmi P2',
  deviceType: 'POS Terminal',
  imei1: '860000000000001',
  serialNumber: 'SN-000001',
  status: 'Available',
  assignedStaffId: null,
  assignedStaffName: null,
  activeDeviceAssignmentId: null,
  storeId: null,
  storeName: null,
  boothId: null,
  boothName: null,
  registeredAt: '2026-08-14T10:00:00.000Z',
  updatedAt: '2026-08-14T11:00:00.000Z',
};

describe('businessAdminDevicesService BA-only callables', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'ba-uid' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
  });

  it('lists with status filter — never businessId or Owner/SA mutation callables', async () => {
    mockCallable.mockResolvedValue({
      data: { devices: [ROW], nextPageToken: 'tok-2' },
    });
    const page = await listBusinessAdminDevicesPage({
      status: 'Assigned',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminDevices'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      status: 'Assigned',
      pageSize: 20,
      pageToken: 'tok-1',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
    expect(page.devices).toHaveLength(1);

    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).not.toContain('listBusinessDevices');
    expect(names).not.toContain('assignBusinessDeviceToAgent');
    expect(names).not.toContain('unmapBusinessDevice');
    expect(names).not.toContain('reassignBusinessDeviceToAgent');
    expect(names).not.toContain('listGlobalDevices');
  });

  it('rejects invalid status including Decommissioned client-side', async () => {
    await expect(
      listBusinessAdminDevicesPage({ status: 'Decommissioned' as never })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('gets by deviceId only via BA callable', async () => {
    mockCallable.mockResolvedValue({ data: { device: ROW } });
    const res = await getBusinessAdminDevice('TB-DEV-000001');
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminDevice'
    );
    expect(mockCallable).toHaveBeenCalledWith({ deviceId: 'TB-DEV-000001' });
    expect(res.device.deviceId).toBe('TB-DEV-000001');
  });
});
