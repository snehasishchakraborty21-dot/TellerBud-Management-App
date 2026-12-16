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
  getBusinessAdminBooth,
  listBusinessAdminBoothsPage,
} from './businessAdminBoothsService';

describe('businessAdminBoothsService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
  });

  it('requires storeId and never uses Owner booth callables', async () => {
    mockCallable.mockResolvedValue({
      data: { booths: [], nextPageToken: null },
    });
    await listBusinessAdminBoothsPage({ storeId: 'TB-STR-000001' });
    mockCallable.mockResolvedValue({
      data: {
        booth: {
          boothId: 'TB-BTH-000001',
          storeId: 'TB-STR-000001',
          boothName: 'Booth A',
          status: 'Active',
          version: 1,
        },
      },
    });
    const got = await getBusinessAdminBooth({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
    });
    expect(got.booth.version).toBe(1);
    const names = mockHttpsCallable.mock.calls.map((c) => c[1]);
    expect(names).toEqual([
      'listBusinessAdminBooths',
      'getBusinessAdminBooth',
    ]);
    expect(mockCallable.mock.calls[0][0]).toMatchObject({
      storeId: 'TB-STR-000001',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('omits booth rows whose status is missing or unknown', async () => {
    mockCallable.mockResolvedValue({
      data: {
        booths: [
          {
            boothId: 'TB-BTH-000001',
            storeId: 'TB-STR-000001',
            boothName: 'Booth A',
            status: 'Archived',
            version: 1,
          },
          {
            boothId: 'TB-BTH-000002',
            storeId: 'TB-STR-000001',
            boothName: 'Missing Status Booth',
            version: 1,
          },
        ],
        nextPageToken: null,
      },
    });
    const listed = await listBusinessAdminBoothsPage({
      storeId: 'TB-STR-000001',
    });
    expect(listed.booths.map((booth) => booth.boothName)).toEqual(['Booth A']);
    expect(listed.booths[0].status).toBe('Archived');
  });

  it('fails getBusinessAdminBooth when status is unknown', async () => {
    mockCallable.mockResolvedValue({
      data: {
        booth: {
          boothId: 'TB-BTH-000001',
          storeId: 'TB-STR-000001',
          boothName: 'Booth A',
          status: 'Suspended',
          version: 1,
        },
      },
    });
    await expect(
      getBusinessAdminBooth({
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
      })
    ).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminBooth response.',
    });
  });

  it('rejects invalid storeId before callable', async () => {
    await expect(
      listBusinessAdminBoothsPage({ storeId: 'bad' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('sends Active, Inactive, and Archived booth status filters exactly', async () => {
    mockCallable.mockResolvedValue({
      data: { booths: [], nextPageToken: null },
    });
    for (const status of ['Active', 'Inactive', 'Archived'] as const) {
      await listBusinessAdminBoothsPage({
        storeId: 'TB-STR-000001',
        status,
      });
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

  it('rejects Suspended booth status before the callable', async () => {
    await expect(
      listBusinessAdminBoothsPage({
        storeId: 'TB-STR-000001',
        status: 'Suspended' as 'Active',
      })
    ).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: 'status must be Active, Inactive, or Archived.',
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
