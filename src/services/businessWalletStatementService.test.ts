import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEligibleStatement } from '../auth/businessWalletStatement.testFixtures';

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
  return {
    mockCallable,
    mockHttpsCallable,
    mockGetFirebaseAuth: vi.fn(() => ({ currentUser: { uid: 'uid-1' } })),
    mockGetFirebaseFunctions: vi.fn(() => ({ region: 'us-central1' })),
    mockIsFirebaseClientConfigured: vi.fn(() => true),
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
  getAdminBusinessWalletStatement,
  getBusinessAdminWalletStatement,
  getBusinessOwnerWalletStatement,
} from './businessWalletStatementService';

const REQUEST = {
  fromDate: '2026-12-01',
  toDate: '2026-12-23',
  format: 'pdf' as const,
};

describe('businessWalletStatementService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockGetFirebaseAuth.mockReturnValue({ currentUser: { uid: 'uid-1' } });
    mockIsFirebaseClientConfigured.mockReturnValue(true);
    mockCallable.mockResolvedValue({ data: makeEligibleStatement() });
  });

  it('calls getAdminBusinessWalletStatement with canonical Business ID', async () => {
    mockCallable.mockResolvedValue({
      data: makeEligibleStatement({}, 'super_admin'),
    });
    await getAdminBusinessWalletStatement('TB-BIZ-996001', REQUEST);
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getAdminBusinessWalletStatement'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      businessId: 'TB-BIZ-996001',
      fromDate: '2026-12-01',
      toDate: '2026-12-23',
      format: 'pdf',
    });
  });

  it('never sends Business identity fields for Owner or Admin', async () => {
    await getBusinessOwnerWalletStatement('TB-BIZ-996001', REQUEST);
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessOwnerWalletStatement'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      fromDate: '2026-12-01',
      toDate: '2026-12-23',
      format: 'pdf',
    });
    expect(mockCallable.mock.calls[0][0]).not.toHaveProperty('businessId');

    mockCallable.mockClear();
    await getBusinessAdminWalletStatement('TB-BIZ-996001', REQUEST);
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'getBusinessAdminWalletStatement'
    );
    expect(mockCallable.mock.calls[0][0]).toEqual({
      fromDate: '2026-12-01',
      toDate: '2026-12-23',
      format: 'pdf',
    });
  });

  it('rejects unsigned sessions before calling Firebase', async () => {
    mockGetFirebaseAuth.mockReturnValue({ currentUser: null });
    await expect(
      getBusinessOwnerWalletStatement('TB-BIZ-996001', REQUEST)
    ).rejects.toMatchObject({ kind: 'authentication_failure' });
    expect(mockCallable).not.toHaveBeenCalled();
  });
});
