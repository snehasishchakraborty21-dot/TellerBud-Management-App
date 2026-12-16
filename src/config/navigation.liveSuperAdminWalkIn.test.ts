import { describe, expect, it } from 'vitest';
import {
  SUPER_ADMIN_NAVIGATION_CONFIG,
  applyLiveSuperAdminNavigation,
  getNavigationConfigForRole,
} from './navigation';

describe('live Super Admin Walk-In navigation', () => {
  it('relabels Mobile Money to Agent-Reported Walk-In Activity', () => {
    const live = applyLiveSuperAdminNavigation(SUPER_ADMIN_NAVIGATION_CONFIG);
    const item = live
      .flatMap((g) => g.items)
      .find((i) => i.id === 'mobile-money-transactions');
    expect(item?.label).toBe('Agent-Reported Walk-In Activity');
    expect(item?.path).toBe('/super-admin/walk-in-transactions');
  });

  it('applies for Firebase SA and keeps demo MM label for local', () => {
    const firebaseNav = getNavigationConfigForRole(
      'super_admin',
      false,
      'firebase'
    );
    const liveItem = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'mobile-money-transactions');
    expect(liveItem?.label).toBe('Agent-Reported Walk-In Activity');

    const demoNav = getNavigationConfigForRole('super_admin', false, 'local');
    const demoItem = demoNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'mobile-money-transactions');
    expect(demoItem?.label).toBe('Mobile Money Transactions');
    expect(demoItem?.path).toBe('/super-admin/mobile-money-transactions');
  });
});
