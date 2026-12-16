import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockListPage = vi.fn();
const currentUserRef = { current: { uid: 'sa-uid' } as { uid: string } | null };

vi.mock('./adminBusinessesService', () => ({
  listAdminBusinessesPage: (...args: unknown[]) => mockListPage(...args),
}));

vi.mock('firebase/functions', () => ({
  httpsCallable: () => vi.fn(),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseAuth: () => ({
    get currentUser() {
      return currentUserRef.current;
    },
  }),
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
}));

function business(
  businessId: string,
  name: string,
  status = 'Active'
) {
  return { businessId, name, status };
}

describe('listActiveBusinessesForDeviceAllocation', () => {
  beforeEach(() => {
    mockListPage.mockReset();
    currentUserRef.current = { uid: 'sa-uid' };
  });

  it('follows multiple Active directory pages and keeps canonical id and name', async () => {
    mockListPage
      .mockResolvedValueOnce({
        businesses: [business('TB-BIZ-000002', 'Zambezi Agency')],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        businesses: [business('TB-BIZ-000001', 'Kabulonga Agency')],
        nextPageToken: null,
      });

    const { listActiveBusinessesForDeviceAllocation } = await import(
      './globalDevicesService'
    );
    const options = await listActiveBusinessesForDeviceAllocation();

    expect(mockListPage).toHaveBeenNthCalledWith(1, {
      pageSize: 50,
      pageToken: null,
      status: 'Active',
    });
    expect(mockListPage).toHaveBeenNthCalledWith(2, {
      pageSize: 50,
      pageToken: 'page-2',
      status: 'Active',
    });
    expect(options).toEqual([
      { businessId: 'TB-BIZ-000001', businessName: 'Kabulonga Agency' },
      { businessId: 'TB-BIZ-000002', businessName: 'Zambezi Agency' },
    ]);
  });

  it('keeps only Active businesses with a canonical id and name', async () => {
    mockListPage.mockResolvedValue({
      businesses: [
        business('TB-BIZ-000001', 'Active Agency', 'Active'),
        business('TB-BIZ-000002', 'Suspended Agency', 'Suspended'),
        business('TB-BIZ-000003', 'Pending Agency', 'Pending'),
        business('not-a-business', 'Invalid Id', 'Active'),
        business('TB-BIZ-000004', '   ', 'Active'),
      ],
      nextPageToken: null,
    });

    const { listActiveBusinessesForDeviceAllocation } = await import(
      './globalDevicesService'
    );
    const options = await listActiveBusinessesForDeviceAllocation();
    expect(options).toEqual([
      { businessId: 'TB-BIZ-000001', businessName: 'Active Agency' },
    ]);
  });

  it('deduplicates canonical business IDs across pages', async () => {
    mockListPage
      .mockResolvedValueOnce({
        businesses: [
          business('TB-BIZ-000001', 'First Name'),
          business(' TB-BIZ-000001 ', 'Later Duplicate'),
        ],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        businesses: [
          business('TB-BIZ-000001', 'Second Page Duplicate'),
          business('TB-BIZ-000002', 'Other Agency'),
        ],
        nextPageToken: null,
      });

    const { listActiveBusinessesForDeviceAllocation } = await import(
      './globalDevicesService'
    );
    const options = await listActiveBusinessesForDeviceAllocation();
    expect(options).toEqual([
      { businessId: 'TB-BIZ-000001', businessName: 'First Name' },
      { businessId: 'TB-BIZ-000002', businessName: 'Other Agency' },
    ]);
  });

  it('returns no options when the Active directory page is empty', async () => {
    mockListPage.mockResolvedValue({ businesses: [], nextPageToken: null });
    const { listActiveBusinessesForDeviceAllocation } = await import(
      './globalDevicesService'
    );
    await expect(listActiveBusinessesForDeviceAllocation()).resolves.toEqual([]);
  });

  it('rejects a directory read failure instead of returning a partial list', async () => {
    mockListPage
      .mockResolvedValueOnce({
        businesses: [business('TB-BIZ-000001', 'First Page Agency')],
        nextPageToken: 'page-2',
      })
      .mockRejectedValueOnce({
        kind: 'service_unavailable',
        message: 'Business Directory is temporarily unavailable.',
      });

    const { listActiveBusinessesForDeviceAllocation } = await import(
      './globalDevicesService'
    );
    await expect(listActiveBusinessesForDeviceAllocation()).rejects.toMatchObject({
      message: 'Business Directory is temporarily unavailable.',
    });
  });

  it('rejects the result when the Super Admin session changes between pages', async () => {
    mockListPage.mockImplementationOnce(async () => {
      currentUserRef.current = { uid: 'sa-uid-2' };
      return {
        businesses: [business('TB-BIZ-000001', 'Previous Session Agency')],
        nextPageToken: 'page-2',
      };
    });

    const { listActiveBusinessesForDeviceAllocation } = await import(
      './globalDevicesService'
    );
    await expect(listActiveBusinessesForDeviceAllocation()).rejects.toMatchObject({
      code: 'session-changed',
    });
    expect(mockListPage).toHaveBeenCalledTimes(1);
  });
});
