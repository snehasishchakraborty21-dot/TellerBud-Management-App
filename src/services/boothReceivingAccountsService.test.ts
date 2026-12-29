import { beforeEach, describe, expect, it, vi } from 'vitest';

const httpsCallableMock = vi.fn();

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    httpsCallableMock(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  getFirebaseAuth: () => ({ currentUser: { uid: 'owner-1' } }),
  isFirebaseClientConfigured: () => true,
}));

import {
  getBusinessOwnerCashPickupProviderApprovals,
  listAdminBoothReceivingAccounts,
  listBusinessOwnerBoothReceivingAccounts,
  reviewAdminBoothReceivingAccount,
  submitBusinessOwnerBoothReceivingAccount,
} from './boothReceivingAccountsService';

describe('boothReceivingAccountsService', () => {
  beforeEach(() => {
    httpsCallableMock.mockReset();
  });

  it('lists masked Owner receiving numbers for an authorized Booth', async () => {
    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        accounts: [
          {
            businessId: 'TB-BIZ-000001',
            storeId: 'TB-STR-000001',
            boothId: 'TB-BTH-000001',
            vendorCode: 'MTN-ZM',
            vendorName: 'MTN',
            version: 1,
            verificationStatus: 'unverified',
            maskedDestination: '*********222',
          },
        ],
      },
    }));
    const accounts = await listBusinessOwnerBoothReceivingAccounts({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
    });
    expect(accounts[0].maskedDestination).toBe('*********222');
    expect(httpsCallableMock.mock.calls[0][1]).toBe(
      'listBusinessOwnerBoothReceivingAccounts'
    );
  });

  it('submits MNO and Bank destinations as canonical mobile numbers', async () => {
    const callable = vi.fn(async () => ({
      data: {
        businessId: 'TB-BIZ-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        vendorCode: 'ZANACO-ZM',
        version: 1,
        verificationStatus: 'unverified',
        maskedDestination: '*********222',
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    await submitBusinessOwnerBoothReceivingAccount({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'ZANACO-ZM',
      destinationType: 'msisdn',
      destinationValue: '0977000222',
      expectedVersion: 0,
    });
    expect(callable).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'ZANACO-ZM',
      destinationType: 'msisdn',
      destinationValue: '+260977000222',
      expectedVersion: 0,
    });
  });

  it('rejects invalid Zambia numbers before calling the backend', async () => {
    await expect(
      submitBusinessOwnerBoothReceivingAccount({
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        vendorCode: 'MTN-ZM',
        destinationType: 'msisdn',
        destinationValue: '12345',
        expectedVersion: 0,
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(httpsCallableMock).not.toHaveBeenCalled();
  });

  it('lists the Super Admin review directory with masked numbers', async () => {
    httpsCallableMock.mockReturnValue(async () => ({
      data: {
        accounts: [
          {
            businessId: 'TB-BIZ-000001',
            storeId: 'TB-STR-000001',
            boothId: 'TB-BTH-000001',
            vendorCode: 'AIRTEL-ZM',
            vendorName: 'Airtel',
            version: 1,
            verificationStatus: 'unverified',
            maskedDestination: '*********333',
          },
        ],
      },
    }));
    const accounts = await listAdminBoothReceivingAccounts({
      verificationStatus: 'unverified',
    });
    expect(accounts[0].maskedDestination).toBe('*********333');
  });

  it('maps a stale receiving-number version to a conflict', async () => {
    httpsCallableMock.mockReturnValue(async () => {
      throw {
        code: 'functions/aborted',
        message: 'The receiving account version has changed.',
        details: { reason: 'account_version_conflict' },
      };
    });
    await expect(
      reviewAdminBoothReceivingAccount({
        businessId: 'TB-BIZ-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        vendorCode: 'MTN-ZM',
        expectedVersion: 1,
        action: 'approve',
      })
    ).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('approves with expectedVersion and requires ownershipIndependentlyVerified false', async () => {
    const callable = vi.fn(async () => ({
      data: {
        businessId: 'TB-BIZ-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
        vendorCode: 'MTN-ZM',
        version: 1,
        verificationStatus: 'verified',
        ownershipIndependentlyVerified: false,
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    const result = await reviewAdminBoothReceivingAccount({
      businessId: 'TB-BIZ-000001',
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      vendorCode: 'MTN-ZM',
      expectedVersion: 1,
      action: 'approve',
    });
    expect(result.ownershipIndependentlyVerified).toBe(false);
  });

  it('reads Owner approved providers with an empty request and no Business ID', async () => {
    const callable = vi.fn(async (_payload: unknown) => ({
      data: {
        businessId: 'TB-BIZ-000001',
        providers: [{ vendorType: 'mno', vendorName: 'MTN', vendorCode: 'MTN-ZM' }],
      },
    }));
    httpsCallableMock.mockReturnValue(callable);
    const result = await getBusinessOwnerCashPickupProviderApprovals();
    expect(httpsCallableMock.mock.calls[0][1]).toBe(
      'getBusinessOwnerCashPickupProviderApprovals'
    );
    expect(callable).toHaveBeenCalledWith({});
    expect(callable.mock.calls[0]?.[0]).toEqual({});
    expect(result.providers[0].vendorCode).toBe('MTN-ZM');
  });
});
