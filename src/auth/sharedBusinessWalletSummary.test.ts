import { describe, expect, it } from 'vitest';
import {
  formatSharedBusinessWalletNgweeAsZmw,
  parseSharedBusinessWalletSummaryResponse,
} from './sharedBusinessWalletSummary';

const PROVISIONED = {
  walletProvisioningState: 'provisioned',
  wallet: {
    currency: 'ZMW',
    settledBalanceNgwee: 150000,
    heldBalanceNgwee: 20000,
    availableBalanceNgwee: 130000,
  },
};

describe('parseSharedBusinessWalletSummaryResponse', () => {
  it('accepts provisioned positive balances', () => {
    expect(parseSharedBusinessWalletSummaryResponse(PROVISIONED)).toEqual(
      PROVISIONED
    );
  });

  it('accepts a genuine zero wallet', () => {
    const zero = {
      walletProvisioningState: 'provisioned',
      wallet: {
        currency: 'ZMW',
        settledBalanceNgwee: 0,
        heldBalanceNgwee: 0,
        availableBalanceNgwee: 0,
      },
    };
    expect(parseSharedBusinessWalletSummaryResponse(zero)).toEqual(zero);
  });

  it('accepts not_provisioned and unavailable with null wallet', () => {
    expect(
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'not_provisioned',
        wallet: null,
      })
    ).toEqual({
      walletProvisioningState: 'not_provisioned',
      wallet: null,
    });
    expect(
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'unavailable',
        wallet: null,
      })
    ).toEqual({
      walletProvisioningState: 'unavailable',
      wallet: null,
    });
  });

  it('rejects malformed, invalid currency, and numeric strings', () => {
    expect(() => parseSharedBusinessWalletSummaryResponse(null)).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'USD',
          settledBalanceNgwee: 100,
          heldBalanceNgwee: 0,
          availableBalanceNgwee: 100,
        },
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalanceNgwee: '150000',
          heldBalanceNgwee: 20000,
          availableBalanceNgwee: 130000,
        },
      })
    ).toThrow();
  });

  it('rejects negative, unsafe, inconsistent, and mismatched states', () => {
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalanceNgwee: -1,
          heldBalanceNgwee: 0,
          availableBalanceNgwee: -1,
        },
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalanceNgwee: Number.MAX_SAFE_INTEGER + 1,
          heldBalanceNgwee: 0,
          availableBalanceNgwee: Number.MAX_SAFE_INTEGER + 1,
        },
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalanceNgwee: 100,
          heldBalanceNgwee: 101,
          availableBalanceNgwee: -1,
        },
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: {
          currency: 'ZMW',
          settledBalanceNgwee: 150000,
          heldBalanceNgwee: 20000,
          availableBalanceNgwee: 129999,
        },
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'provisioned',
        wallet: null,
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'not_provisioned',
        wallet: PROVISIONED.wallet,
      })
    ).toThrow();
    expect(() =>
      parseSharedBusinessWalletSummaryResponse({
        walletProvisioningState: 'unknown',
        wallet: null,
      })
    ).toThrow();
  });
});

describe('formatSharedBusinessWalletNgweeAsZmw', () => {
  it('formats Zambia amounts with integer ngwee precision', () => {
    expect(formatSharedBusinessWalletNgweeAsZmw(0)).toBe('ZMW 0.00');
    expect(formatSharedBusinessWalletNgweeAsZmw(130000)).toBe('ZMW 1,300.00');
    expect(formatSharedBusinessWalletNgweeAsZmw(125000000)).toBe(
      'ZMW 1,250,000.00'
    );
    expect(formatSharedBusinessWalletNgweeAsZmw(12500000099)).toBe(
      'ZMW 125,000,000.99'
    );
  });
});
