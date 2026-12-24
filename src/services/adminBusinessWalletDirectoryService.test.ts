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

import { listAdminBusinessWallets } from './adminBusinessWalletDirectoryService';

const emptyPage = {
  businesses: [],
  nextPageToken: null,
};

describe('adminBusinessWalletDirectoryService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'sa-1' });
    mockCallable.mockResolvedValue({ data: emptyPage });
  });

  it('sends directory pageSize and omits unused filters', async () => {
    await listAdminBusinessWallets({ pageSize: 20, pageToken: 'cursor-a' });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'listAdminBusinessWallets'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      pageToken: 'cursor-a',
    });
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /businessId|status|walletProvisioningState|phone|email/
    );
  });

  it('sends combined directory filters', async () => {
    await listAdminBusinessWallets({
      pageSize: 20,
      status: 'Suspended',
      walletProvisioningState: 'provisioned',
    });
    expect(mockCallable).toHaveBeenCalledWith({
      pageSize: 20,
      status: 'Suspended',
      walletProvisioningState: 'provisioned',
    });
  });

  it('sends exact lookup without pagination or filters', async () => {
    await listAdminBusinessWallets({ businessId: 'TB-BIZ-123456' });
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-123456',
    });
    expect(JSON.stringify(mockCallable.mock.calls[0][0])).not.toMatch(
      /pageSize|pageToken|status|walletProvisioningState/
    );
  });

  it('rejects exact lookup mixed with directory fields', async () => {
    await expect(
      listAdminBusinessWallets({
        businessId: 'TB-BIZ-123456',
        pageSize: 20,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('rejects mock wallet IDs for live lookup', async () => {
    await expect(
      listAdminBusinessWallets({ businessId: 'TB-BWL-000002' })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('refuses signed-out sessions before the callable', async () => {
    mockCurrentUser.mockReturnValue(null as unknown as { uid: string });
    await expect(listAdminBusinessWallets()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });
});
