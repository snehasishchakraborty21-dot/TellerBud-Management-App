import { describe, expect, it } from 'vitest';
import {
  normalizeAdminCustomerWalletCustomerId,
  normalizeAdminCustomerWalletPhone,
  parseAdminCustomerWalletDirectoryItem,
  parseListAdminCustomerWalletsResponse,
} from './adminCustomerWalletDirectory';

const provisioned = {
  customerId: 'uid-cus-001',
  customerName: 'Mwape Banda',
  phoneE164: '+260971234567',
  registrationStatus: 'active',
  registrationComplete: true,
  walletProvisioningState: 'provisioned',
  currency: 'ZMW',
  availableBalance: '125.00',
  settledBalance: '150.00',
  heldBalance: '25.00',
  walletUpdatedAt: '2026-12-18T08:00:00.000Z',
};

describe('parseListAdminCustomerWalletsResponse', () => {
  it('keeps provisioned balances including genuine zero', () => {
    const page = parseListAdminCustomerWalletsResponse({
      customers: [
        provisioned,
        {
          ...provisioned,
          customerId: 'uid-cus-zero',
          availableBalance: '0.00',
          settledBalance: '0.00',
          heldBalance: '0.00',
        },
      ],
      nextPageToken: 'page-2',
    });
    expect(page.customers[0].availableBalance).toBe('125.00');
    expect(page.customers[1].availableBalance).toBe('0.00');
    expect(page.nextPageToken).toBe('page-2');
  });

  it('keeps missing wallets distinct from zero and fail-closes malformed money', () => {
    expect(
      parseAdminCustomerWalletDirectoryItem({
        ...provisioned,
        walletProvisioningState: 'not_provisioned',
        currency: null,
        availableBalance: null,
        settledBalance: null,
        heldBalance: null,
        walletUpdatedAt: null,
      })
    ).toMatchObject({
      walletProvisioningState: 'not_provisioned',
      availableBalance: null,
      settledBalance: null,
      heldBalance: null,
    });

    expect(
      parseAdminCustomerWalletDirectoryItem({
        ...provisioned,
        availableBalance: 'bad',
      })
    ).toMatchObject({
      walletProvisioningState: 'unavailable',
      availableBalance: null,
      settledBalance: null,
      heldBalance: null,
    });
  });
});

describe('Zambia mobile and Customer ID search normalization', () => {
  it('accepts nine local digits and complete +260 numbers', () => {
    expect(normalizeAdminCustomerWalletPhone('971234567')).toEqual({
      ok: true,
      phoneE164: '+260971234567',
    });
    expect(normalizeAdminCustomerWalletPhone('+260971234567')).toEqual({
      ok: true,
      phoneE164: '+260971234567',
    });
    expect(normalizeAdminCustomerWalletPhone('260971234567')).toEqual({
      ok: true,
      phoneE164: '+260971234567',
    });
  });

  it('rejects malformed numbers and unsupported country codes', () => {
    expect(normalizeAdminCustomerWalletPhone('97123').ok).toBe(false);
    expect(normalizeAdminCustomerWalletPhone('+2609712345678').ok).toBe(false);
    expect(normalizeAdminCustomerWalletPhone('+27123456789')).toEqual({
      ok: false,
      message: 'Only Zambia +260 mobile numbers are supported.',
    });
  });

  it('trims Customer ID whitespace and preserves case', () => {
    expect(normalizeAdminCustomerWalletCustomerId('  Uid-Cus-001  ')).toEqual({
      ok: true,
      customerId: 'Uid-Cus-001',
    });
  });
});
