import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockCallable,
  mockHttpsCallable,
  mockGetFirebaseAuth,
  mockIsFirebaseClientConfigured,
} = vi.hoisted(() => {
  const mockCallable = vi.fn();
  const mockHttpsCallable = vi.fn(
    (_functions: unknown, _name: string) => mockCallable
  );
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth: vi.fn(() => ({ currentUser: { uid: 'ba-uid' } })),
    mockIsFirebaseClientConfigured: vi.fn(() => true),
  };
});

vi.mock('firebase/functions', () => ({ httpsCallable: mockHttpsCallable }));
vi.mock('../lib/firebase', () => ({
  getFirebaseAuth: () => mockGetFirebaseAuth(),
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  isFirebaseClientConfigured: () => mockIsFirebaseClientConfigured(),
}));

import {
  getBusinessAdminStaff,
  listBusinessAdminStaffPage,
} from './businessAdminStaffService';

const STAFF = {
  staffId: 'TB-BAD-000001',
  firstName: 'Mwape',
  lastName: 'Banda',
  role: 'business_admin',
  status: 'Active',
  storeId: null,
  boothId: null,
  storeName: null,
  boothName: null,
  createdAt: null,
};

describe('businessAdminStaffService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('lists with role/status filters and never sends businessId', async () => {
    mockCallable.mockResolvedValue({
      data: { staff: [STAFF], nextPageToken: null },
    });
    await listBusinessAdminStaffPage({
      role: 'agent',
      status: 'Active',
      pageSize: 10,
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessAdminStaff'
    );
    expect(mockCallable.mock.calls[0][0]).toMatchObject({
      role: 'agent',
      status: 'Active',
      pageSize: 10,
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('never calls Owner staff callables', async () => {
    mockCallable.mockResolvedValue({ data: { staff: [], nextPageToken: null } });
    await listBusinessAdminStaffPage();
    mockCallable.mockResolvedValue({ data: { staff: STAFF } });
    await getBusinessAdminStaff('TB-BAD-000001');
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).toEqual(['listBusinessAdminStaff', 'getBusinessAdminStaff']);
    expect(names.some((n) => String(n).includes('listBusinessStaff'))).toBe(
      false
    );
  });
});
