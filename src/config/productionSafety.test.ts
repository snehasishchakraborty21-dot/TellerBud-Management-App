import { describe, expect, it } from 'vitest';
import { getNavigationConfigForRole } from './navigation';
import {
  assertDemoOperationalActionsAllowed,
  getPostAuthLandingPath,
  getProductionBlockedRedirect,
  isBusinessOwnerPath,
  isDemoUiEnabled,
  isPathAllowedInProduction,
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

  it('blocks mock-backed Admin URLs when entered directly in production', () => {
    expect(isPathAllowedInProduction('/super-admin/dashboard', true)).toBe(
      false
    );
    expect(
      isPathAllowedInProduction('/super-admin/wallets/customers', true)
    ).toBe(false);
    expect(
      isPathAllowedInProduction('/super-admin/wallets/ledger', true)
    ).toBe(false);
    expect(
      getProductionBlockedRedirect('/super-admin/dashboard', true, true)
    ).toBe(PRODUCTION_SUPER_ADMIN_HOME);
    expect(
      getProductionBlockedRedirect('/super-admin/dashboard', false, true)
    ).toBe('/login');
  });

  it('blocks Business Owner routes in production', () => {
    expect(isBusinessOwnerPath('/business-owner/dashboard')).toBe(true);
    expect(isPathAllowedInProduction('/business-owner/dashboard', true)).toBe(
      false
    );
    expect(
      getProductionBlockedRedirect('/business-owner/dashboard', false, true)
    ).toBe('/login');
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
});

describe('production navigation', () => {
  it('Super Admin production nav only exposes Credit Customer Wallet', () => {
    const nav = getNavigationConfigForRole('super_admin', true);
    const paths = nav.flatMap((g) =>
      g.items.flatMap((item) => [
        item.path,
        ...(item.children?.map((c) => c.path) ?? []),
      ])
    );
    expect(paths).toEqual([PRODUCTION_SUPER_ADMIN_HOME]);
    expect(paths).not.toContain('/super-admin/dashboard');
    expect(paths).not.toContain('/super-admin/wallets/customers');
  });

  it('development Super Admin nav keeps dashboard and mock sections', () => {
    const nav = getNavigationConfigForRole('super_admin', false);
    const paths = nav.flatMap((g) => g.items.map((item) => item.path));
    expect(paths).toContain('/super-admin/dashboard');
    expect(paths).toContain(PRODUCTION_SUPER_ADMIN_HOME);
    expect(paths).toContain('/super-admin/wallets/customers');
  });

  it('production Business Owner nav is empty', () => {
    expect(getNavigationConfigForRole('business_owner', true)).toEqual([]);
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

  it('does not land Business Owner on a BO dashboard in production', () => {
    expect(getPostAuthLandingPath('business_owner', true)).toBe('/login');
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
