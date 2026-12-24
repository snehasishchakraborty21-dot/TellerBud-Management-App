import { describe, expect, it } from 'vitest';
import {
  SUPER_ADMIN_NAVIGATION_CONFIG,
  applyLiveSuperAdminNavigation,
  getNavigationConfigForRole,
} from './navigation';

describe('live Super Admin Cash Pickup navigation', () => {
  it('relabels Customer Requests to Cash Pickup Requests without badge counts', () => {
    const live = applyLiveSuperAdminNavigation(SUPER_ADMIN_NAVIGATION_CONFIG);
    const item = live
      .flatMap((g) => g.items)
      .find((i) => i.id === 'customer-requests');
    expect(item?.label).toBe('Cash Pickup Requests');
    expect(item?.badge).toBeUndefined();
    expect(item?.path).toBe('/super-admin/operations/requests');
  });

  it('applies live label for Firebase Super Admin and keeps demo label for local', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    expect(
      firebaseNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'customer-requests')?.label
    ).toBe('Cash Pickup Requests');

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'customer-requests')?.label
    ).toBe('Customer Requests');
  });

  it('relabels All Transactions to Completed Transactions for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveItem = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'all-transactions');
    expect(liveItem?.label).toBe('Completed Transactions');
    expect(liveItem?.badge).toBeUndefined();

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'all-transactions')?.label
    ).toBe('All Transactions');
  });

  it('marks Agent-to-Agent Liquidity ops unavailable for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveItem = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'agent-to-agent-liquidity');
    expect(liveItem?.label).toBe('Agent Liquidity Ops (Unavailable)');
    expect(liveItem?.badge).toBeUndefined();
    expect(liveItem?.path).toBe(
      '/super-admin/operations/agent-to-agent-liquidity'
    );

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'agent-to-agent-liquidity')?.label
    ).toBe('Agent-to-Agent Liquidity');
  });

  it('exposes live Charges & Revenue for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveCharges = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'charges-commissions');
    expect(liveCharges?.label).toBe('Charges & Revenue');
    expect(liveCharges?.path).toBe('/super-admin/transactions/commissions');
    expect(liveCharges?.badge).toBeUndefined();

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'charges-commissions')?.label
    ).toBe('Charges & Revenue');
  });

  it('marks Customer Withdrawals unavailable for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveWd = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'customer-withdrawals');
    expect(liveWd?.label).toBe('Customer Withdrawals (Unavailable)');
    expect(liveWd?.badge).toBeUndefined();
    expect(liveWd?.path).toBe('/super-admin/wallets/customer-withdrawals');

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'customer-withdrawals')?.label
    ).toBe('Customer Withdrawals');
  });

  it('enables Customer Wallets for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveWallets = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'customer-wallets');
    expect(liveWallets?.label).toBe('Customer Wallets');
    expect(liveWallets?.badge).toBeUndefined();
    expect(liveWallets?.path).toBe('/super-admin/wallets/customers');

    const productionNav = getNavigationConfigForRole(
      'super_admin',
      true,
      'firebase'
    );
    expect(
      productionNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'customer-wallets')?.label
    ).toBe('Customer Wallets');

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'customer-wallets')?.label
    ).toBe('Customer Wallets');
  });

  it('clears Business Onboarding mock badge for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const businesses = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'businesses');
    expect(businesses?.badge).toBeUndefined();
    const onboarding = businesses?.children?.find(
      (c) => c.id === 'business-onboarding'
    );
    expect(onboarding?.badge).toBeUndefined();

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    const demoOnboarding = demoNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'businesses')
      ?.children?.find((c) => c.id === 'business-onboarding');
    expect(demoOnboarding?.badge).toBe(3);
  });

  it('keeps People Customers live for Firebase Super Admin (no Unavailable label)', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveCustomers = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'customers');
    expect(liveCustomers?.label).toBe('Customers');
    expect(liveCustomers?.badge).toBeUndefined();
    expect(liveCustomers?.path).toBe('/super-admin/people/customers');

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav.flatMap((g) => g.items).find((i) => i.id === 'customers')?.label
    ).toBe('Customers');
  });

  it('marks Business Global Wallets and Wallet Funding unavailable for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const items = firebaseNav.flatMap((g) => g.items);
    expect(items.find((i) => i.id === 'business-agent-wallets')?.label).toBe(
      'Business Global Wallets (Unavailable)'
    );
    expect(items.find((i) => i.id === 'business-agent-wallets')?.badge).toBeUndefined();
    expect(items.find((i) => i.id === 'wallet-ledger')?.label).toBe(
      'Wallet Ledger'
    );
    expect(items.find((i) => i.id === 'add-funds')?.label).toBe(
      'Wallet Funding (Unavailable)'
    );

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    const demoItems = demoNav.flatMap((g) => g.items);
    expect(demoItems.find((i) => i.id === 'business-agent-wallets')?.label).toBe(
      'Business Global Wallets'
    );
    expect(demoItems.find((i) => i.id === 'wallet-ledger')?.label).toBe(
      'Wallet Ledger'
    );
    expect(demoItems.find((i) => i.id === 'add-funds')?.label).toBe(
      'Wallet Funding'
    );
  });

  it('marks API & Ledger Reconciliation unavailable for live Firebase Super Admin', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveItem = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'api-ledger-reconciliation');
    expect(liveItem?.label).toBe(
      'API & Ledger Reconciliation (Unavailable)'
    );
    expect(liveItem?.badge).toBeUndefined();
    expect(liveItem?.path).toBe('/super-admin/wallets/reconciliation');

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    expect(
      demoNav
        .flatMap((g) => g.items)
        .find((i) => i.id === 'api-ledger-reconciliation')?.label
    ).toBe('API & Ledger Reconciliation');
  });

  it('keeps Vendors + Vendor Eligibility live and marks other mock Configuration Unavailable', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const items = firebaseNav.flatMap((g) => g.items);

    expect(items.find((i) => i.id === 'vendors')?.label).toBe('Vendors');
    expect(items.find((i) => i.id === 'vendor-eligibility')?.label).toBe(
      'Vendor Eligibility'
    );
    expect(items.find((i) => i.id === 'service-modes')?.label).toBe(
      'Service Modes'
    );
    expect(items.find((i) => i.id === 'revenue-split-settings')?.label).toBe(
      'Cash Pickup Fee Configuration'
    );
    expect(items.find((i) => i.id === 'revenue-split-settings')?.path).toBe(
      '/super-admin/configuration/revenue-split'
    );
    expect(items.find((i) => i.id === 'notifications-config')?.label).toBe(
      'Notifications'
    );
    expect(items.find((i) => i.id === 'system-settings')?.label).toBe(
      'System Settings'
    );
    expect(items.find((i) => i.id === 'provinces-cities')?.label).toBe(
      'Provinces & Cities'
    );
    expect(items.find((i) => i.id === 'device-allocation')?.label).toBe(
      'Device Allocation'
    );
    for (const id of [
      'vendors',
      'vendor-eligibility',
      'service-modes',
      'revenue-split-settings',
      'notifications-config',
      'system-settings',
      'provinces-cities',
      'device-allocation',
    ]) {
      expect(items.find((i) => i.id === id)?.badge).toBeUndefined();
    }

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    const demoItems = demoNav.flatMap((g) => g.items);
    expect(demoItems.find((i) => i.id === 'vendors')?.label).toBe('Vendors');
    expect(demoItems.find((i) => i.id === 'system-settings')?.label).toBe(
      'System Settings'
    );
    expect(demoItems.find((i) => i.id === 'provinces-cities')?.label).toBe(
      'Provinces & Cities'
    );
  });
});
