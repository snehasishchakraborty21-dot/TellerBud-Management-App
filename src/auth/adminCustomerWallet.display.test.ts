import { describe, expect, it } from 'vitest';
import {
  adminCustomerWalletActivityClassification,
  adminCustomerWalletActivityCredit,
  adminCustomerWalletActivityDebit,
  adminCustomerWalletActivityHeldChange,
  adminCustomerWalletActivityStatusLabel,
  adminCustomerWalletProvisioningLabel,
  formatAdminCustomerWalletDirectoryCardAmount,
  formatAdminCustomerWalletListingAmount,
  formatAdminCustomerWalletTimestamp,
  formatAdminCustomerWalletZmw,
  formatAdminCustomerWalletZmwOrDash,
} from './adminCustomerWallet';

describe('admin customer wallet display helpers', () => {
  it('does not format missing amounts as zero', () => {
    expect(formatAdminCustomerWalletZmwOrDash(null)).toBe('—');
    expect(formatAdminCustomerWalletZmwOrDash('0.00')).toBe('ZMW 0.00');
    expect(formatAdminCustomerWalletListingAmount(null)).toBe('—');
    expect(formatAdminCustomerWalletListingAmount('0.00')).toBe('0.00');
    expect(formatAdminCustomerWalletZmw('1250.00')).toBe('ZMW 1,250.00');
    expect(
      formatAdminCustomerWalletDirectoryCardAmount(
        'provisioned',
        'ZMW',
        '125.00'
      )
    ).toBe('ZMW 125.00');
    expect(
      formatAdminCustomerWalletDirectoryCardAmount(
        'provisioned',
        'ZMW',
        '0.00'
      )
    ).toBe('ZMW 0.00');
    expect(
      formatAdminCustomerWalletDirectoryCardAmount(
        'provisioned',
        'ZMW',
        '1250000.00'
      )
    ).toBe('ZMW 1,250,000.00');
    expect(
      formatAdminCustomerWalletDirectoryCardAmount(
        'not_provisioned',
        null,
        null
      )
    ).toBe('—');
    expect(
      formatAdminCustomerWalletDirectoryCardAmount(
        'unavailable',
        'ZMW',
        '10.00'
      )
    ).toBe('—');
    expect(
      formatAdminCustomerWalletDirectoryCardAmount(
        'provisioned',
        null,
        '10.00'
      )
    ).toBe('—');
  });

  it('formats activity timestamps in Africa/Lusaka', () => {
    expect(formatAdminCustomerWalletTimestamp(null)).toBe('—');
    expect(
      formatAdminCustomerWalletTimestamp('2026-12-18T08:00:00.000Z')
    ).toMatch(/18 Dec 2026/);
  });

  it('classifies holds, credits, and test funding without inventing settled debits', () => {
    expect(
      adminCustomerWalletActivityCredit({
        type: 'manual_credit',
        amount: '150.00',
      })
    ).toBe('150.00');
    expect(
      adminCustomerWalletActivityCredit({
        type: 'hold_created',
        amount: '25.00',
      })
    ).toBeNull();
    expect(
      adminCustomerWalletActivityCredit({
        type: 'emulator_seed',
        amount: '5.00',
      })
    ).toBeNull();
    expect(
      adminCustomerWalletActivityDebit({
        type: 'hold_created',
        amount: '25.00',
      })
    ).toBeNull();
    expect(
      adminCustomerWalletActivityDebit({
        type: 'hold_settled',
        amount: '25.00',
      })
    ).toBe('25.00');
    expect(
      adminCustomerWalletActivityHeldChange({
        type: 'hold_created',
        amount: '25.00',
      })
    ).toBe('+25.00');
    expect(
      adminCustomerWalletActivityHeldChange({
        type: 'hold_released',
        amount: '25.00',
      })
    ).toBe('−25.00');
    expect(adminCustomerWalletActivityClassification('hold_created')).toBe(
      'Hold created'
    );
    expect(adminCustomerWalletActivityClassification('hold_settled')).toBe(
      'Debit'
    );
    expect(adminCustomerWalletActivityClassification('hold_released')).toBe(
      'Hold released'
    );
    expect(adminCustomerWalletActivityStatusLabel('unsupported')).toBe(
      'Unsupported'
    );
    expect(adminCustomerWalletProvisioningLabel('not_provisioned')).toBe(
      'Not Provisioned'
    );
  });
});
