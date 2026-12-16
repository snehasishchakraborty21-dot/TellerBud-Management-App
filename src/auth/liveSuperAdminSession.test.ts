import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../types/auth';
import {
  LIVE_SUPER_ADMIN_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_CUSTOMER_REQUESTS_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_ORG_DEVICES_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_REVENUE_SPLIT_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_SERVICE_MODES_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_VENDORS_BLOCKED_MESSAGE,
  LIVE_SUPER_ADMIN_MOCK_WALK_IN_BLOCKED_MESSAGE,
  isLiveFirebaseSuperAdminSession,
  refuseLiveSuperAdminMockAgentLiquidityRead,
  refuseLiveSuperAdminMockAllTransactionsRead,
  refuseLiveSuperAdminMockChargesRead,
  refuseLiveSuperAdminMockCustomersRead,
  refuseLiveSuperAdminMockCustomerRequestsRead,
  refuseLiveSuperAdminMockMobileMoneyRead,
  refuseLiveSuperAdminMockNotificationsConfigRead,
  refuseLiveSuperAdminMockOrgDevicesRead,
  refuseLiveSuperAdminMockRevenueSplitRead,
  refuseLiveSuperAdminMockServiceModesRead,
  refuseLiveSuperAdminMockSystemSettingsRead,
  refuseLiveSuperAdminMockSystemSettingsWrite,
  refuseLiveSuperAdminMockVendorsRead,
  refuseLiveSuperAdminMockWalkInRead,
} from './liveSuperAdminSession';

function actor(
  partial: Partial<AuthenticatedUser> &
    Pick<AuthenticatedUser, 'role' | 'authSource'>
): AuthenticatedUser {
  return {
    uid: 'uid-1',
    fullName: 'Test User',
    email: 'test@example.com',
    roleLabel: partial.role,
    initials: 'TU',
    accountStatus: 'Active',
    ...partial,
  };
}

describe('live Super Admin Customer Requests gate', () => {
  it('is true only for Firebase Super Admins', () => {
    expect(
      isLiveFirebaseSuperAdminSession(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBe(true);
    expect(
      isLiveFirebaseSuperAdminSession(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBe(false);
    expect(
      isLiveFirebaseSuperAdminSession(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBe(false);
  });

  it('blocks mock Customer Requests reads for live Firebase Super Admin', () => {
    const blocked = refuseLiveSuperAdminMockCustomerRequestsRead(
      actor({ role: 'super_admin', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_CUSTOMER_REQUESTS_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveSuperAdminMockCustomerRequestsRead(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBeNull();
  });

  it('blocks mock Customer directory reads for live Firebase Super Admin', () => {
    const blocked = refuseLiveSuperAdminMockCustomersRead(
      actor({ role: 'super_admin', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_CUSTOMERS_BLOCKED_MESSAGE,
    });
    expect(blocked?.error).toMatch(/Mock Customer directory/i);
    expect(blocked?.error).toMatch(/listAdminCustomers/i);
    expect(blocked?.error).toMatch(/Credit Customer Wallet/i);
    expect(
      refuseLiveSuperAdminMockCustomersRead(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveSuperAdminMockCustomersRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBeNull();
  });

  it('blocks mock Walk-In and Mobile Money for live Firebase Super Admin', () => {
    expect(
      refuseLiveSuperAdminMockWalkInRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_WALK_IN_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveSuperAdminMockMobileMoneyRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveSuperAdminMockWalkInRead(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBeNull();
  });

  it('blocks mock All Transactions for live Firebase Super Admin', () => {
    expect(
      refuseLiveSuperAdminMockAllTransactionsRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
    });
    expect(LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE).toMatch(
      /Completed Cash Pickup/i
    );
    expect(LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE).toMatch(
      /Completed Agent Liquidity/i
    );
    expect(LIVE_SUPER_ADMIN_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE).toMatch(
      /Completed Owner Cash\/Float/i
    );
    expect(
      refuseLiveSuperAdminMockAllTransactionsRead(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBeNull();
  });

  it('blocks mock Charges & Revenue for live Firebase Super Admin', () => {
    expect(
      refuseLiveSuperAdminMockChargesRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE,
    });
    expect(LIVE_SUPER_ADMIN_MOCK_CHARGES_BLOCKED_MESSAGE).toMatch(
      /not paid earnings/i
    );
    expect(
      refuseLiveSuperAdminMockChargesRead(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveSuperAdminMockChargesRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBeNull();
  });

  it('blocks mock Agent Liquidity operations for live Firebase Super Admin', () => {
    expect(
      refuseLiveSuperAdminMockAgentLiquidityRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_SUPER_ADMIN_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
    });
    expect(LIVE_SUPER_ADMIN_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE).toMatch(
      /Completed Agent Liquidity/i
    );
    expect(LIVE_SUPER_ADMIN_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE).toMatch(
      /in-progress peer requests or offers/i
    );
    expect(
      refuseLiveSuperAdminMockAgentLiquidityRead(
        actor({ role: 'super_admin', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveSuperAdminMockAgentLiquidityRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBeNull();
  });

  it('blocks mock Configuration family features for live Firebase Super Admin only', () => {
    const live = actor({ role: 'super_admin', authSource: 'firebase' });
    const demo = actor({ role: 'super_admin', authSource: 'local' });
    const owner = actor({ role: 'business_owner', authSource: 'firebase' });

    expect(refuseLiveSuperAdminMockVendorsRead(live)?.blocked).toBe(true);
    expect(refuseLiveSuperAdminMockServiceModesRead(live)?.blocked).toBe(true);
    expect(LIVE_SUPER_ADMIN_MOCK_SERVICE_MODES_BLOCKED_MESSAGE).toMatch(
      /listAdminServiceModes/i
    );
    expect(refuseLiveSuperAdminMockRevenueSplitRead(live)?.blocked).toBe(true);
    expect(LIVE_SUPER_ADMIN_MOCK_REVENUE_SPLIT_BLOCKED_MESSAGE).toMatch(
      /getAdminRevenueSplitSettings/i
    );
    expect(
      refuseLiveSuperAdminMockNotificationsConfigRead(live)?.blocked
    ).toBe(true);
    expect(refuseLiveSuperAdminMockSystemSettingsRead(live)?.blocked).toBe(
      true
    );
    expect(refuseLiveSuperAdminMockOrgDevicesRead(live)?.blocked).toBe(true);

    expect(refuseLiveSuperAdminMockVendorsRead(demo)).toBeNull();
    expect(refuseLiveSuperAdminMockServiceModesRead(demo)).toBeNull();
    expect(refuseLiveSuperAdminMockRevenueSplitRead(demo)).toBeNull();
    expect(refuseLiveSuperAdminMockNotificationsConfigRead(demo)).toBeNull();
    expect(refuseLiveSuperAdminMockSystemSettingsRead(demo)).toBeNull();
    expect(refuseLiveSuperAdminMockOrgDevicesRead(demo)).toBeNull();

    expect(refuseLiveSuperAdminMockVendorsRead(owner)).toBeNull();
    expect(refuseLiveSuperAdminMockSystemSettingsWrite(owner)).toBeNull();
    expect(LIVE_SUPER_ADMIN_MOCK_VENDORS_BLOCKED_MESSAGE).toMatch(
      /listAdminVendors/i
    );
    expect(LIVE_SUPER_ADMIN_MOCK_VENDORS_BLOCKED_MESSAGE).toMatch(
      /getAdminVendorEligibility/i
    );
    expect(LIVE_SUPER_ADMIN_MOCK_ORG_DEVICES_BLOCKED_MESSAGE).toMatch(
      /listGlobalDevices/i
    );
  });
});
