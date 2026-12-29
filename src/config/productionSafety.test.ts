import { describe, expect, it } from 'vitest';
import { getNavigationConfigForRole } from './navigation';
import {
  assertDemoOperationalActionsAllowed,
  getPostAuthLandingPath,
  getProductionBlockedRedirect,
  isBusinessOwnerPath,
  isBusinessOwnerPortalEnabled,
  isDemoUiEnabled,
  isMockBackedAdminPath,
  isPathAllowedInProduction,
  PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES,
  PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES,
  PRODUCTION_SUPER_ADMIN_HOME,
} from './productionSafety';
import { attemptDemoBusinessLogin } from '../auth/demoBusinessAuth';

describe('production path allow-list', () => {
  it('allows live Credit Customer Wallet and login in production', () => {
    expect(
      isPathAllowedInProduction(PRODUCTION_SUPER_ADMIN_HOME, true)
    ).toBe(true);
    expect(isPathAllowedInProduction('/login', true)).toBe(true);
    expect(isPathAllowedInProduction('/', true)).toBe(true);
  });

  it('allows Business Onboarding review/activation/passcode routes in production', () => {
    expect(
      isPathAllowedInProduction('/super-admin/people/business-onboarding', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/people/business-onboarding/app-1',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/people/business-onboarding/app-1/tablet-onboarding',
        true
      )
    ).toBe(true);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/people/business-onboarding',
        true,
        true
      )
    ).toBeNull();
  });

  it('allows the nine sa_reads UI surfaces in production', () => {
    const surfaces = [
      '/super-admin/dashboard',
      '/super-admin/people/customers',
      '/super-admin/people/customers/cust-1',
      '/super-admin/configuration/vendors',
      '/super-admin/configuration/vendors/AIRTEL-ZM',
      '/super-admin/configuration/vendor-eligibility',
      '/super-admin/configuration/service-modes',
      '/super-admin/configuration/service-modes/cashPickup',
      '/super-admin/configuration/revenue-split',
      '/super-admin/configuration/revenue-split-settings',
    ];
    for (const path of surfaces) {
      expect(isPathAllowedInProduction(path, true)).toBe(true);
      expect(getProductionBlockedRedirect(path, true, true)).toBeNull();
    }
  });

  it('allows Business Directory list and detail routes in production', () => {
    expect(
      isPathAllowedInProduction('/super-admin/people/businesses', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/people/businesses/TB-BIZ-000001',
        true
      )
    ).toBe(true);
    expect(
      getProductionBlockedRedirect('/super-admin/people/businesses', true, true)
    ).toBeNull();
  });

  it('allows Cash Pickup Requests list route in production (Step 26J)', () => {
    expect(
      isPathAllowedInProduction('/super-admin/operations/requests', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/operations/requests/TB-CPR-000100',
        true
      )
    ).toBe(true);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/operations/requests',
        true,
        true
      )
    ).toBeNull();
    expect(isMockBackedAdminPath('/super-admin/operations/requests', true)).toBe(
      false
    );
  });

  it('blocks mock-only and unfinished financial Admin URLs in production', () => {
    const blocked = [
      '/super-admin/wallets/customer-withdrawals',
      '/super-admin/wallets/add-funds',
      '/super-admin/wallets/reconciliation',
      '/super-admin/operations/agent-to-agent-liquidity',
      '/super-admin/mobile-money-transactions',
      '/super-admin/wallets/customer-withdrawals/TB-WDL-008812',
      '/super-admin/wallets/add-funds/TB-FND-1052-01',
      '/super-admin/wallets/ledger/TB-LED-0001',
      '/super-admin/wallets/reconciliation/TB-REC-1041-02',
      '/super-admin/wallets/business-agent/TB-BWL-000002',
      '/super-admin/wallets/business-agent/TB-BIZ-123456/extra',
      '/super-admin/business-global-wallets',
      '/super-admin/operations/agent-to-agent-liquidity/TB-ATL-7001',
      '/super-admin/mobile-money-transactions/TB-MM-0001',
    ];
    for (const path of blocked) {
      expect(isPathAllowedInProduction(path, true)).toBe(false);
      expect(isMockBackedAdminPath(path, true)).toBe(true);
    }
    expect(isPathAllowedInProduction('/business-global-wallets', true)).toBe(
      false
    );
    expect(isPathAllowedInProduction('/super-admin/wallets/ledger', true)).toBe(
      true
    );
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/credit-customer-wallet',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction('/super-admin/transactions/commissions', true)
    ).toBe(true);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/wallets/customer-withdrawals',
        true,
        true
      )
    ).toBe(PRODUCTION_SUPER_ADMIN_HOME);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/wallets/customer-withdrawals',
        false,
        true
      )
    ).toBe('/login');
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
      isPathAllowedInProduction('/super-admin/wallets/business-agent', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/business-agent/TB-BIZ-123456',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/business-agent/TB-BWL-000002',
        true
      )
    ).toBe(false);
    expect(
      isPathAllowedInProduction(
        '/super-admin/wallets/business-agent/not-an-id',
        true
      )
    ).toBe(false);
    expect(
      isPathAllowedInProduction('/super-admin/customer-wallets', true)
    ).toBe(false);
    // Allowed live surfaces are not redirected by the path gate (auth still applies).
    expect(
      getProductionBlockedRedirect('/super-admin/dashboard', false, true)
    ).toBeNull();
  });

  it('allows live Business Owner routes in production and blocks signup', () => {
    expect(isBusinessOwnerPath('/business-owner/dashboard')).toBe(true);
    expect(isPathAllowedInProduction('/business-owner/dashboard', true)).toBe(
      true
    );
    expect(
      isPathAllowedInProduction('/business-owner/organization/users', true)
    ).toBe(true);
    for (const allowed of [
      '/business-owner/transactions/commissions',
      '/business-owner/transactions/commissions/CHG-1',
      '/business-owner/mobile-money-transactions',
      '/business-owner/wallets/global-wallet',
      '/business-owner/wallets/ledger',
      '/business-owner/communication/notifications',
      '/business-owner/communication/chat-report',
      '/business-owner/communication/chat-report/REQ-1',
      '/business-owner/organization/devices',
      '/business-owner/organization/devices/TB-DEV-1',
      '/business-owner/organization/balance-adjustments',
    ]) {
      expect(isPathAllowedInProduction(allowed, true)).toBe(true);
    }
    for (const blocked of [
      '/transactions/commissions',
      '/mobile-money-transactions',
      '/wallets/global-wallet',
      '/wallets/ledger',
      '/wallet-ledger',
      '/communication/notifications',
      '/notifications',
      '/communication/chat-report',
      '/chat-report',
      '/organization/devices',
      '/organization/balance-adjustments',
    ]) {
      expect(isPathAllowedInProduction(blocked, true)).toBe(false);
    }
    expect(
      getProductionBlockedRedirect('/business-owner/dashboard', false, true)
    ).toBeNull();
    expect(
      getProductionBlockedRedirect('/business-signup', false, true)
    ).toBe('/login');
  });

  it('allows full Admin and Business Owner paths in development', () => {
    expect(isPathAllowedInProduction('/super-admin/dashboard', false)).toBe(
      true
    );
    expect(
      isPathAllowedInProduction('/business-owner/dashboard', false)
    ).toBe(true);
    expect(getProductionBlockedRedirect('/super-admin/dashboard', true, false)).toBeNull();
    expect(isDemoUiEnabled(false)).toBe(true);
    expect(assertDemoOperationalActionsAllowed(false)).toBe(true);
  });

  it('documents the live Super Admin prefix allow-list', () => {
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      PRODUCTION_SUPER_ADMIN_HOME
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/people/business-onboarding'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/people/businesses'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/dashboard'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/operations/requests'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/operations/transaction-verification'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/walk-in-transactions'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/transactions/all'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/transactions/commissions'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/people/agents'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/configuration/provinces-cities'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/configuration/devices'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/configuration/notifications'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/configuration/settings'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/wallets/customers'
    );
    expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).toContain(
      '/super-admin/wallets/business-agent'
    );
  });

  it('allows Super Admin notification list and detail without shared aliases', () => {
    const detail =
      '/super-admin/configuration/notifications/notif_sa_' + 'a'.repeat(32);
    expect(
      isPathAllowedInProduction('/super-admin/configuration/notifications', true)
    ).toBe(true);
    expect(isPathAllowedInProduction(detail, true)).toBe(true);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/configuration/notifications',
        true,
        true
      )
    ).toBeNull();
    expect(getProductionBlockedRedirect(detail, true, true)).toBeNull();
    expect(
      isMockBackedAdminPath('/super-admin/configuration/notifications', true)
    ).toBe(false);
    expect(isMockBackedAdminPath(detail, true)).toBe(false);
    for (const blocked of [
      '/notifications',
      '/notifications/notif_sa_' + 'a'.repeat(32),
      '/configuration/notifications',
      '/super-admin/notifications',
      '/super-admin/configuration/notifications-archive',
    ]) {
      expect(isPathAllowedInProduction(blocked, true)).toBe(false);
    }
    expect(
      isPathAllowedInProduction(
        '/business-owner/communication/notifications',
        true
      )
    ).toBe(true);
    const ownerPaths = getNavigationConfigForRole(
      'business_owner',
      true,
      'firebase'
    ).flatMap((group) => group.items.map((item) => item.path));
    const adminPaths = getNavigationConfigForRole(
      'business_admin',
      true,
      'firebase'
    ).flatMap((group) => group.items.map((item) => item.path));
    expect(ownerPaths).not.toContain('/super-admin/configuration/notifications');
    expect(adminPaths).not.toContain('/super-admin/configuration/notifications');
    const saPaths = getNavigationConfigForRole(
      'super_admin',
      true,
      'firebase'
    ).flatMap((group) => group.items.map((item) => item.path));
    expect(saPaths).toContain('/super-admin/configuration/notifications');
  });

  it('allows the Super Admin settings hub and its live configuration links', () => {
    const hub = '/super-admin/configuration/settings';
    expect(isPathAllowedInProduction(hub, true)).toBe(true);
    expect(getProductionBlockedRedirect(hub, true, true)).toBeNull();
    expect(isMockBackedAdminPath(hub, true)).toBe(false);
    expect(isPathAllowedInProduction('/settings', true)).toBe(false);
    expect(isPathAllowedInProduction('/configuration/settings', true)).toBe(false);
    expect(
      isPathAllowedInProduction('/super-admin/configuration/settings-archive', true)
    ).toBe(false);
    for (const path of [
      '/super-admin/configuration/vendors',
      '/super-admin/configuration/vendor-eligibility',
      '/super-admin/configuration/service-modes',
      '/super-admin/configuration/revenue-split',
      '/super-admin/configuration/provinces-cities',
      '/super-admin/configuration/devices',
      '/super-admin/configuration/notifications',
    ]) {
      expect(isPathAllowedInProduction(path, true)).toBe(true);
    }
    const ownerPaths = getNavigationConfigForRole(
      'business_owner',
      true,
      'firebase'
    ).flatMap((group) => group.items.map((item) => item.path));
    const adminPaths = getNavigationConfigForRole(
      'business_admin',
      true,
      'firebase'
    ).flatMap((group) => group.items.map((item) => item.path));
    expect(ownerPaths).not.toContain(hub);
    expect(adminPaths).not.toContain(hub);
  });

  it('allows TellerBud Employees list and detail routes in production', () => {
    expect(
      isPathAllowedInProduction('/super-admin/people/agents', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/people/agents/TB-EMP-000001',
        true
      )
    ).toBe(true);
    expect(
      getProductionBlockedRedirect('/super-admin/people/agents', true, true)
    ).toBeNull();
    expect(
      getProductionBlockedRedirect(
        '/super-admin/people/agents/TB-EMP-000001',
        true,
        true
      )
    ).toBeNull();
    expect(isMockBackedAdminPath('/super-admin/people/agents', true)).toBe(
      false
    );
    expect(
      isMockBackedAdminPath('/super-admin/people/agents/TB-EMP-000001', true)
    ).toBe(false);
    expect(PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES).not.toContain(
      '/super-admin/people/agents'
    );
  });

  it('allows provinces-cities and devices in the local production allow-list', () => {
    expect(PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES).toEqual([]);
    expect(
      isPathAllowedInProduction('/super-admin/configuration/devices', true)
    ).toBe(true);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/configuration/devices',
        true,
        true
      )
    ).toBeNull();
    expect(
      isMockBackedAdminPath('/super-admin/configuration/devices', true)
    ).toBe(false);
    expect(PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES).not.toContain(
      '/super-admin/configuration/devices'
    );
    expect(
      isPathAllowedInProduction(
        '/super-admin/configuration/devices-archive',
        true
      )
    ).toBe(false);
    expect(
      isPathAllowedInProduction(
        '/super-admin/configuration/provinces-cities',
        true
      )
    ).toBe(true);
    expect(
      getProductionBlockedRedirect(
        '/super-admin/configuration/provinces-cities',
        true,
        true
      )
    ).toBeNull();
    expect(
      isMockBackedAdminPath('/super-admin/configuration/provinces-cities', true)
    ).toBe(false);
    expect(PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES).not.toContain(
      '/super-admin/configuration/provinces-cities'
    );
    expect(isPathAllowedInProduction('/super-admin/walk-in-transactions', true)).toBe(
      true
    );
    expect(
      isPathAllowedInProduction(
        '/super-admin/walk-in-transactions/TB-WLK-000001',
        true
      )
    ).toBe(true);
    expect(isPathAllowedInProduction('/super-admin/transactions/all', true)).toBe(
      true
    );
    expect(
      isPathAllowedInProduction(
        '/super-admin/transactions/all/req-done-1',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction('/super-admin/transactions/commissions', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/super-admin/transactions/commissions/TB-REQ-CHG010',
        true
      )
    ).toBe(true);
    expect(
      isPathAllowedInProduction('/super-admin/charges-commissions', true)
    ).toBe(false);
    expect(isPathAllowedInProduction('/charges-commissions', true)).toBe(false);
    expect(PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES).not.toContain(
      '/super-admin/people/businesses'
    );
    expect(PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES).not.toContain(
      '/super-admin/operations/requests'
    );
    for (const prefix of PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES) {
      expect(PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES).not.toContain(prefix);
      expect(isPathAllowedInProduction(prefix, true)).toBe(false);
      expect(isPathAllowedInProduction(`${prefix}/detail-1`, true)).toBe(false);
      expect(isMockBackedAdminPath(prefix, true)).toBe(true);
    }
  });
});

describe('production portal gates', () => {
  it('enables Business Owner portal entry while keeping demo UI off in production', () => {
    expect(isBusinessOwnerPortalEnabled(true)).toBe(true);
    expect(isBusinessOwnerPortalEnabled(false)).toBe(true);
    expect(isDemoUiEnabled(true)).toBe(false);
    expect(assertDemoOperationalActionsAllowed(true)).toBe(false);
  });
});

describe('production navigation', () => {
  it('Super Admin production nav exposes live SA surfaces and hides mock wallets', () => {
    const nav = getNavigationConfigForRole('super_admin', true, 'firebase');
    const paths = nav.flatMap((g) =>
      g.items.flatMap((item) => [
        item.path,
        ...(item.children?.map((c) => c.path) ?? []),
      ])
    );
    expect(paths).toContain(PRODUCTION_SUPER_ADMIN_HOME);
    expect(paths).toContain('/super-admin/dashboard');
    expect(paths).toContain('/super-admin/people/customers');
    expect(paths).toContain('/super-admin/people/business-onboarding');
    expect(paths).toContain('/super-admin/people/businesses');
    expect(paths).toContain('/super-admin/operations/requests');
    expect(paths).toContain('/super-admin/configuration/vendors');
    expect(paths).toContain('/super-admin/configuration/vendor-eligibility');
    expect(paths).toContain('/super-admin/configuration/service-modes');
    expect(paths).toContain('/super-admin/configuration/revenue-split');
    expect(paths).toContain('/super-admin/wallets/customers');
    expect(paths).toContain('/super-admin/wallets/business-agent');
    expect(paths).toContain('/super-admin/wallets/ledger');
    expect(paths).not.toContain('/super-admin/wallets/add-funds');
    expect(paths).not.toContain('/super-admin/wallets/customer-withdrawals');
    expect(paths).toContain('/super-admin/people/agents');
    expect(paths).toContain('/super-admin/configuration/devices');
    expect(paths).toContain('/super-admin/walk-in-transactions');
    expect(paths).toContain('/super-admin/transactions/all');
    expect(paths).toContain('/super-admin/transactions/commissions');
    expect(paths).toContain('/super-admin/configuration/provinces-cities');
    const charges = nav
      .flatMap((group) => group.items)
      .find((item) => item.path === '/super-admin/transactions/commissions');
    expect(charges?.label).toBe('Charges & Revenue');
    const employees = nav
      .flatMap((group) => group.items)
      .find((item) => item.path === '/super-admin/people/agents');
    expect(employees?.label).toBe('TellerBud Employees');
  });

  it('keeps Owner and Business Admin agent routes on the business portal', () => {
    const ownerNav = getNavigationConfigForRole(
      'business_owner',
      true,
      'firebase'
    );
    const ownerAgents = ownerNav
      .flatMap((group) => group.items)
      .find((item) => item.id === 'agents');
    expect(ownerAgents?.label).toBe('Agents');
    expect(ownerAgents?.path).toBe('/business-owner/agents');
    expect(
      ownerNav.flatMap((group) => group.items.map((item) => item.path))
    ).not.toContain('/super-admin/people/agents');

    const adminNav = getNavigationConfigForRole(
      'business_admin',
      true,
      'firebase'
    );
    const adminAgents = adminNav
      .flatMap((group) => group.items)
      .find((item) => item.id === 'agents');
    expect(adminAgents?.label).toBe('Agents');
    expect(adminAgents?.path).toBe('/business-owner/agents');
    expect(
      adminNav.flatMap((group) => group.items.map((item) => item.path))
    ).not.toContain('/super-admin/people/agents');

    expect(isPathAllowedInProduction('/business-owner/agents', true)).toBe(true);
    expect(
      isPathAllowedInProduction('/business-owner/agents/TB-AGT-000001', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction('/business-owner/people/agents', true)
    ).toBe(true);
    expect(
      isPathAllowedInProduction(
        '/business-owner/people/agents/TB-AGT-000001',
        true
      )
    ).toBe(true);
  });

  it('development Super Admin nav keeps dashboard and mock sections', () => {
    const nav = getNavigationConfigForRole('super_admin', false);
    const paths = nav.flatMap((g) => g.items.map((item) => item.path));
    expect(paths).toContain('/super-admin/dashboard');
    expect(paths).toContain(PRODUCTION_SUPER_ADMIN_HOME);
    expect(paths).toContain('/super-admin/wallets/customers');
  });

  it('production Business Owner nav exposes live Owner destinations', () => {
    const nav = getNavigationConfigForRole('business_owner', true, 'firebase');
    const paths = nav.flatMap((g) => g.items.map((item) => item.path));
    expect(paths.length).toBeGreaterThan(0);
    expect(paths).toContain('/business-owner/dashboard');
    expect(paths).toContain('/business-owner/operations/live');
  });
});

describe('post-auth landing', () => {
  it('sends Super Admin to credit wallet in production and dashboard in development', () => {
    expect(getPostAuthLandingPath('super_admin', true)).toBe(
      PRODUCTION_SUPER_ADMIN_HOME
    );
    expect(getPostAuthLandingPath('super_admin', false)).toBe(
      '/super-admin/dashboard'
    );
  });

  it('lands Business Owner and Business Admin on the Owner dashboard in production', () => {
    expect(getPostAuthLandingPath('business_owner', true)).toBe(
      '/business-owner/dashboard'
    );
    expect(getPostAuthLandingPath('business_admin', true)).toBe(
      '/business-owner/dashboard'
    );
    expect(getPostAuthLandingPath('business_owner', false)).toBe(
      '/business-owner/dashboard'
    );
  });
});

describe('demo credentials gate', () => {
  it('refuses demo Business Owner login when demo UI is disabled', () => {
    expect(
      attemptDemoBusinessLogin('test1@gmail.com', '12345', {
        allowDemo: false,
      })
    ).toBeNull();
    expect(
      attemptDemoBusinessLogin(
        'chileshe.mwamba@lusakaagency.zm',
        'password123',
        { allowDemo: false }
      )
    ).toBeNull();
  });

  it('allows demo Business Owner login in non-production (Vitest/dev) mode', () => {
    // Vitest runs with import.meta.env.PROD === false, so credentials are available.
    const user = attemptDemoBusinessLogin('test1@gmail.com', '12345');
    expect(user?.role).toBe('business_owner');
    expect(user?.authSource).toBe('local');
  });
});
