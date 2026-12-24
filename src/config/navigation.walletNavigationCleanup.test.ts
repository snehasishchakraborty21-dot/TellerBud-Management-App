import { describe, expect, it } from 'vitest';
import {
  BUSINESS_OWNER_NAVIGATION_CONFIG,
  SUPER_ADMIN_NAVIGATION_CONFIG,
  getNavigationConfigForRole,
} from './navigation';
import {
  getProductionBlockedRedirect,
  isPathAllowedInProduction,
  PRODUCTION_SUPER_ADMIN_HOME,
} from './productionSafety';

function walletItems(
  nav: ReturnType<typeof getNavigationConfigForRole>
): Array<{ id: string; label: string; path: string }> {
  const group = nav.find((g) => g.id === 'wallets-payments');
  return (group?.items ?? []).map((item) => ({
    id: item.id,
    label: item.label,
    path: item.path,
  }));
}

const APPROVED_WALLET_ORDER = [
  'customer-wallets',
  'credit-customer-wallet',
  'business-agent-wallets',
  'wallet-ledger',
] as const;

const DEFERRED_WALLET_PATHS = [
  '/super-admin/wallets/add-funds',
  '/super-admin/wallets/add-funds/TB-FND-1052-01',
  '/super-admin/wallets/funding',
  '/super-admin/wallet-funding',
  '/wallet-funding',
  '/super-admin/wallets/customer-withdrawals',
  '/super-admin/wallets/customer-withdrawals/TB-WDL-008812',
  '/super-admin/wallets/withdrawals',
  '/wallets/customer-withdrawals',
] as const;

describe('STEP 12C.1 Super Admin wallets navigation cleanup', () => {
  it('hides deferred Wallet Funding and Customer Withdrawals from live Super Admin nav', () => {
    const liveNav = getNavigationConfigForRole('super_admin', false, 'firebase');
    const liveItems = liveNav.flatMap((g) => g.items);
    const labels = liveItems.map((item) => item.label);

    expect(liveItems.find((item) => item.id === 'add-funds')).toBeUndefined();
    expect(
      liveItems.find((item) => item.id === 'customer-withdrawals')
    ).toBeUndefined();
    expect(labels).not.toContain('Wallet Funding');
    expect(labels).not.toContain('Wallet Funding (Unavailable)');
    expect(labels).not.toContain('Customer Withdrawals');
    expect(labels).not.toContain('Customer Withdrawals (Unavailable)');
    expect(labels.join(' ')).not.toMatch(/Version 1\.2/i);
    expect(labels.join(' ')).not.toMatch(/coming soon/i);
  });

  it('keeps the four approved wallet items visible in the required order', () => {
    const liveNav = getNavigationConfigForRole('super_admin', false, 'firebase');
    const items = walletItems(liveNav);
    const approved = items.filter((item) =>
      APPROVED_WALLET_ORDER.includes(
        item.id as (typeof APPROVED_WALLET_ORDER)[number]
      )
    );

    expect(approved.map((item) => item.id)).toEqual([...APPROVED_WALLET_ORDER]);
    expect(approved.map((item) => item.label)).toEqual([
      'Customer Wallets',
      'Credit Customer Wallet',
      'Business Global Wallets',
      'Wallet Ledger',
    ]);
    expect(approved.map((item) => item.path)).toEqual([
      '/super-admin/wallets/customers',
      '/super-admin/wallets/credit-customer-wallet',
      '/super-admin/wallets/business-agent',
      '/super-admin/wallets/ledger',
    ]);
  });

  it('applies the same live wallet order in production Super Admin navigation', () => {
    const productionNav = getNavigationConfigForRole(
      'super_admin',
      true,
      'firebase'
    );
    const items = walletItems(productionNav);
    const approved = items.filter((item) =>
      APPROVED_WALLET_ORDER.includes(
        item.id as (typeof APPROVED_WALLET_ORDER)[number]
      )
    );

    expect(approved.map((item) => item.id)).toEqual([...APPROVED_WALLET_ORDER]);
    expect(items.find((item) => item.id === 'add-funds')).toBeUndefined();
    expect(
      items.find((item) => item.id === 'customer-withdrawals')
    ).toBeUndefined();
    expect(items.map((item) => item.label)).not.toContain(
      'Wallet Funding (Unavailable)'
    );
    expect(items.map((item) => item.label)).not.toContain(
      'Customer Withdrawals (Unavailable)'
    );
  });

  it('preserves demo Super Admin Wallet Funding and Customer Withdrawals', () => {
    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    const items = walletItems(demoNav);

    expect(items[0]?.label).toBe('Wallet Funding');
    expect(items.find((item) => item.id === 'customer-withdrawals')?.label).toBe(
      'Customer Withdrawals'
    );
    expect(
      SUPER_ADMIN_NAVIGATION_CONFIG.flatMap((g) => g.items).find(
        (item) => item.id === 'add-funds'
      )?.path
    ).toBe('/super-admin/wallets/add-funds');
  });

  it('keeps Customer Wallet, Business Wallet, and Wallet Ledger routes protected or accessible as before', () => {
    expect(
      isPathAllowedInProduction('/super-admin/wallets/customers', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/customers/uid-cus-001',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/credit-customer-wallet',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction('/super-admin/wallets/business-agent', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/business-agent/TB-BIZ-123456',
        true
      )
    ).toBe(true);
    expect(isPathAllowedInProduction('/super-admin/wallets/ledger', true)).toBe(
      true
    );

    const ownerNav = getNavigationConfigForRole(
      'business_owner',
      true,
      'firebase'
    );
    const adminNav = getNavigationConfigForRole(
      'business_admin',
      true,
      'firebase'
    );
    expect(
      ownerNav.flatMap((g) => g.items).find((item) => item.id === 'wallet-ledger')
        ?.path
    ).toBe('/business-owner/wallets/ledger');
    expect(
      adminNav.flatMap((g) => g.items).find((item) => item.id === 'wallet-ledger')
        ?.path
    ).toBe('/business-owner/wallets/ledger');
  });

  it('keeps deferred wallet routes and aliases blocked in production', () => {
    for (const path of DEFERRED_WALLET_PATHS) {
      expect(isPathAllowedInProduction(path, true)).toBe(false);
      expect(getProductionBlockedRedirect(path, true, true)).toBe(
        PRODUCTION_SUPER_ADMIN_HOME
      );
      expect(getProductionBlockedRedirect(path, false, true)).toBe('/login');
    }
  });

  it('does not change Business Owner or Business Admin portal navigation', () => {
    const ownerLive = getNavigationConfigForRole(
      'business_owner',
      false,
      'firebase'
    );
    const adminLive = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const ownerLabels = ownerLive.flatMap((g) => g.items.map((item) => item.label));
    const adminLabels = adminLive.flatMap((g) => g.items.map((item) => item.label));

    expect(ownerLabels).toContain('Global Wallet');
    expect(ownerLabels).toContain('Wallet Ledger');
    expect(ownerLabels).toContain('Charges & Revenue (Unavailable)');
    expect(ownerLabels).toContain('Balance Adjustments (Unavailable)');
    expect(adminLabels).toContain('Global Wallet');
    expect(adminLabels).toContain('Wallet Ledger');
    expect(adminLabels).toContain('Charges & Revenue (Unavailable)');
    expect(adminLabels).not.toContain('Balance Adjustments (Unavailable)');

    const ownerDemo = BUSINESS_OWNER_NAVIGATION_CONFIG.flatMap((g) =>
      g.items.map((item) => item.label)
    );
    expect(ownerDemo).toContain('Global Wallet');
    expect(ownerDemo).toContain('Charges & Revenue');
  });

  it('keeps Credit Customer Wallet available for live Super Admin manual funding', () => {
    const liveNav = getNavigationConfigForRole('super_admin', false, 'firebase');
    expect(
      liveNav
        .flatMap((g) => g.items)
        .find((item) => item.id === 'credit-customer-wallet')?.label
    ).toBe('Credit Customer Wallet');
  });
});
