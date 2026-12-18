import { describe, expect, it } from 'vitest';
import {
  parseGetAdminCustomerWalletSummaryResponse,
  parseListAdminCustomerWalletActivityResponse,
} from './adminCustomerWallet';

describe('parseGetAdminCustomerWalletSummaryResponse', () => {
  it('keeps a missing wallet distinct from a provisioned zero wallet', () => {
    expect(
      parseGetAdminCustomerWalletSummaryResponse(
        {
          customerId: 'uid-cus-001',
          walletProvisioningState: 'not_provisioned',
          wallet: null,
        },
        'uid-cus-001'
      )
    ).toEqual({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });

    expect(
      parseGetAdminCustomerWalletSummaryResponse(
        {
          customerId: 'uid-cus-001',
          walletProvisioningState: 'provisioned',
          wallet: {
            currency: 'ZMW',
            settledBalance: '0.00',
            heldAmount: '0.00',
            availableAmount: '0.00',
          },
        },
        'uid-cus-001'
      ).wallet
    ).toEqual({
      currency: 'ZMW',
      settledBalance: '0.00',
      heldAmount: '0.00',
      availableAmount: '0.00',
    });
  });

  it('treats a malformed provisioned wallet as unavailable without inventing balances', () => {
    expect(
      parseGetAdminCustomerWalletSummaryResponse(
        {
          customerId: 'uid-cus-001',
          walletProvisioningState: 'provisioned',
          wallet: {
            currency: 'ZMW',
            settledBalance: 'bad',
            heldAmount: '0.00',
            availableAmount: '0.00',
          },
        },
        'uid-cus-001'
      )
    ).toEqual({
      customerId: 'uid-cus-001',
      walletProvisioningState: 'unavailable',
      wallet: null,
    });
  });
});

describe('parseListAdminCustomerWalletActivityResponse', () => {
  it('strips amounts from unsupported rows and keeps test-data types', () => {
    const page = parseListAdminCustomerWalletActivityResponse(
      {
        customerId: 'uid-cus-001',
        walletProvisioningState: 'provisioned',
        activityStatus: 'unsupported_wallet_activity',
        includesTestData: true,
        nextPageToken: null,
        entries: [
          {
            entryId: 'e-unsupported',
            type: 'mystery',
            amount: '12.00',
            createdAt: '2026-12-18T08:00:00.000Z',
            reference: 'should-drop',
          },
          {
            entryId: 'e-seed',
            type: 'emulator_seed',
            amount: '5.00',
            createdAt: '2026-12-18T07:00:00.000Z',
            reference: null,
            settledBalanceAfter: '5.00',
            heldAmountAfter: '0.00',
            availableAmountAfter: '5.00',
          },
        ],
      },
      'uid-cus-001'
    );

    expect(page.entries[0]).toEqual({
      entryId: 'e-unsupported',
      type: 'unsupported',
      amount: null,
      createdAt: '2026-12-18T08:00:00.000Z',
      reference: null,
      settledBalanceAfter: null,
      heldAmountAfter: null,
      availableAmountAfter: null,
    });
    expect(page.entries[1].type).toBe('emulator_seed');
    expect(page.entries[1].amount).toBe('5.00');
    expect(page.includesTestData).toBe(true);
    expect(page.activityStatus).toBe('unsupported_wallet_activity');
  });

  it('keeps an empty incomplete page from looking like ordinary empty history', () => {
    const page = parseListAdminCustomerWalletActivityResponse(
      {
        customerId: 'uid-cus-001',
        walletProvisioningState: 'provisioned',
        activityStatus: 'unsupported_wallet_activity',
        includesTestData: false,
        nextPageToken: null,
        entries: [],
      },
      'uid-cus-001'
    );
    expect(page.entries).toEqual([]);
    expect(page.activityStatus).toBe('unsupported_wallet_activity');
    expect(page.nextPageToken).toBeNull();
  });

  it('treats mapped unsupported or test-data rows as partial or test history', () => {
    const page = parseListAdminCustomerWalletActivityResponse(
      {
        customerId: 'uid-cus-001',
        walletProvisioningState: 'provisioned',
        activityStatus: 'ok',
        includesTestData: false,
        nextPageToken: null,
        entries: [
          {
            entryId: 'e-unknown',
            type: 'cash_withdrawal',
            amount: '9.00',
            createdAt: '2026-12-18T08:00:00.000Z',
          },
          {
            entryId: 'e-seed',
            type: 'test_data',
            amount: '5.00',
            createdAt: '2026-12-18T07:00:00.000Z',
          },
        ],
      },
      'uid-cus-001'
    );
    expect(page.activityStatus).toBe('unsupported_wallet_activity');
    expect(page.includesTestData).toBe(true);
    expect(page.entries[0]).toMatchObject({
      type: 'unsupported',
      amount: null,
    });
  });
});
