import { describe, expect, it } from 'vitest';
import {
  formatAdminBusinessWalletCardNgwee,
  formatAdminBusinessWalletDirectoryTimestamp,
  formatAdminBusinessWalletListingNgwee,
  normalizeAdminBusinessWalletBusinessId,
  parseAdminBusinessWalletDirectoryItem,
  parseListAdminBusinessWalletsResponse,
} from './adminBusinessWalletDirectory';

const provisioned = {
  businessId: 'TB-BIZ-123456',
  name: 'Lusaka Agency',
  status: 'Active',
  ownerPublicId: 'TB-BOO-123456',
  ownerName: 'Mwape Banda',
  walletProvisioningState: 'provisioned',
  currency: 'ZMW',
  settledBalanceNgwee: 12500,
  heldBalanceNgwee: 0,
  availableBalanceNgwee: 12500,
  walletUpdatedAt: '2026-12-18T08:00:00.000Z',
  lastWalletActivityAt: '2026-12-18T08:00:00.000Z',
};

describe('adminBusinessWalletDirectory formatting', () => {
  it('converts ngwee to ZMW without floating-point drift', () => {
    expect(formatAdminBusinessWalletListingNgwee(0)).toBe('0.00');
    expect(formatAdminBusinessWalletListingNgwee(1)).toBe('0.01');
    expect(formatAdminBusinessWalletListingNgwee(100)).toBe('1.00');
    expect(formatAdminBusinessWalletListingNgwee(12500)).toBe('125.00');
    expect(formatAdminBusinessWalletListingNgwee(500000)).toBe('5,000.00');
    expect(formatAdminBusinessWalletListingNgwee(125000000)).toBe(
      '1,250,000.00'
    );
    expect(formatAdminBusinessWalletCardNgwee('provisioned', 'ZMW', 0)).toBe(
      'ZMW 0.00'
    );
    expect(
      formatAdminBusinessWalletCardNgwee('not_provisioned', null, null)
    ).toBe('—');
  });

  it('formats financial timestamps in Africa/Lusaka', () => {
    expect(
      formatAdminBusinessWalletDirectoryTimestamp('2026-12-18T08:00:00.000Z')
    ).toMatch(/18 Dec 2026/);
    expect(formatAdminBusinessWalletDirectoryTimestamp(null)).toBe('—');
  });

  it('validates canonical Business IDs', () => {
    expect(normalizeAdminBusinessWalletBusinessId('TB-BIZ-123456')).toEqual({
      ok: true,
      businessId: 'TB-BIZ-123456',
    });
    expect(normalizeAdminBusinessWalletBusinessId('TB-BWL-000002').ok).toBe(
      false
    );
    expect(normalizeAdminBusinessWalletBusinessId('').ok).toBe(false);
  });
});

describe('adminBusinessWalletDirectory parsers', () => {
  it('preserves genuine zero balances', () => {
    const row = parseAdminBusinessWalletDirectoryItem({
      ...provisioned,
      settledBalanceNgwee: 0,
      heldBalanceNgwee: 0,
      availableBalanceNgwee: 0,
    });
    expect(row.availableBalanceNgwee).toBe(0);
    expect(row.settledBalanceNgwee).toBe(0);
    expect(row.heldBalanceNgwee).toBe(0);
  });

  it('keeps missing wallets without fabricated balances', () => {
    const row = parseAdminBusinessWalletDirectoryItem({
      ...provisioned,
      walletProvisioningState: 'not_provisioned',
      currency: null,
      settledBalanceNgwee: null,
      heldBalanceNgwee: null,
      availableBalanceNgwee: null,
      walletUpdatedAt: null,
      lastWalletActivityAt: null,
    });
    expect(row.walletProvisioningState).toBe('not_provisioned');
    expect(row.availableBalanceNgwee).toBeNull();
  });

  it('fail-closes malformed provisioned money as unavailable', () => {
    const row = parseAdminBusinessWalletDirectoryItem({
      ...provisioned,
      heldBalanceNgwee: 20000,
      availableBalanceNgwee: 12500,
    });
    expect(row.walletProvisioningState).toBe('unavailable');
    expect(row.settledBalanceNgwee).toBeNull();
  });

  it('validates the directory envelope', () => {
    const parsed = parseListAdminBusinessWalletsResponse({
      businesses: [provisioned],
      nextPageToken: 'cursor-a',
    });
    expect(parsed.businesses).toHaveLength(1);
    expect(parsed.nextPageToken).toBe('cursor-a');
    expect(() =>
      parseListAdminBusinessWalletsResponse({ businesses: 'nope' })
    ).toThrow();
  });
});
