import { describe, expect, it } from 'vitest';
import { MOCK_AGENTS } from '../data/mockAgentData';
import { MOCK_CASH_FLOAT_REQUESTS } from '../data/mockCashFloatData';
import { MOCK_AGENT_LIQUIDITY_REQUESTS } from '../data/mockAgentLiquidityData';
import { MOCK_BUSINESS_WALLET, MOCK_GLOBAL_WALLET_ACTIVITIES } from '../data/mockWalletData';
import { adminService } from '../services/mockAdminService';
import { organizationService } from '../services/organizationService';
import { getAgentOperationalHistory } from '../utils/agentHistoryUtils';
import type { AuthenticatedUser } from '../types/auth';

const liveOwner = {
  role: 'business_owner' as const,
  authSource: 'firebase' as const,
};

const liveBa = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
};

const liveSa = {
  role: 'super_admin' as const,
  authSource: 'firebase' as const,
};

const demoOwner: AuthenticatedUser = {
  uid: 'USR-BO-DEMO',
  fullName: 'Demo Owner',
  email: 'owner@example.com',
  role: 'business_owner',
  roleLabel: 'Business Owner',
  businessId: 'BIZ-LUS-001',
  businessName: 'Lusaka Central Express Agency',
  initials: 'DO',
  accountStatus: 'Active',
  authSource: 'local',
};

const liveOwnerUser: AuthenticatedUser = {
  ...demoOwner,
  uid: 'USR-BO-LIVE',
  fullName: 'Live Owner',
  initials: 'LO',
  authSource: 'firebase',
};

describe('agent/wallet/cash-float/liquidity live isolation after empty-safe seeds', () => {
  it('keeps Vitest demo seeds populated', () => {
    expect(import.meta.env.PROD).toBe(false);
    expect(MOCK_AGENTS.length).toBeGreaterThan(0);
    expect(MOCK_CASH_FLOAT_REQUESTS.length).toBeGreaterThan(0);
    expect(MOCK_AGENT_LIQUIDITY_REQUESTS.length).toBeGreaterThan(0);
    expect(MOCK_BUSINESS_WALLET).not.toBeNull();
    expect(MOCK_GLOBAL_WALLET_ACTIVITIES.length).toBeGreaterThan(0);
  });

  it('does not revive mock agent, cash-float, liquidity, or wallet rows for live Firebase sessions', async () => {
    const liveAgents = await adminService.getAgents({}, undefined, 'BIZ-LUS-001', liveOwner);
    expect(liveAgents.items).toEqual([]);
    expect(liveAgents.total).toBe(0);
    expect(await adminService.getAgentById('TB-AGT-1024', 'BIZ-LUS-001', liveOwner)).toBeNull();
    expect(await adminService.getAgentById('TB-AGT-1024', 'BIZ-LUS-001', liveBa)).toBeNull();

    const liveCashFloat = await adminService.getCashFloatRequests(
      {},
      undefined,
      'Lusaka Central Express Agency',
      liveOwner
    );
    expect(liveCashFloat.items).toEqual([]);
    expect(await adminService.getCashFloatRequestByReference('TB-CFR-5001', liveOwner)).toBeNull();
    expect(await adminService.getCashFloatRequestByReference('TB-CFR-5001', liveBa)).toBeNull();

    const liveLiquidity = await adminService.getAgentLiquidityRequests(
      undefined,
      undefined,
      undefined,
      liveSa
    );
    expect(liveLiquidity.items).toEqual([]);
    expect(
      await adminService.getAgentLiquidityRequestByReference('TB-ATL-7001', undefined, liveSa)
    ).toBeNull();

    expect(await adminService.getBusinessWallet('BIZ-LUS-001', liveOwner)).toBeNull();
    expect(await adminService.getBusinessWallet('BIZ-LUS-001', liveSa)).toBeNull();
    expect(await adminService.getGlobalWalletActivities('BIZ-LUS-001', liveOwner)).toEqual([]);
    expect(await adminService.getBusinessWalletLedger('BIZ-LUS-001', liveSa)).toEqual([]);

    const liveHistory = getAgentOperationalHistory(MOCK_AGENTS[0], liveOwner);
    expect(liveHistory.available).toBe(false);

    expect(
      organizationService.getAgentCurrentBalance(liveOwnerUser, 'TB-AGT-1024', 'Cash Balance')
    ).toBe(0);
  });

  it('keeps local demo reads populated and does not treat a missing live wallet as zero', async () => {
    const demoAgents = await adminService.getAgents(
      {},
      undefined,
      'BIZ-LUS-001',
      { role: 'business_owner', authSource: 'local' }
    );
    expect(demoAgents.items.length).toBeGreaterThan(0);
    expect(demoAgents.items.some((row) => row.id === 'TB-AGT-1024')).toBe(true);

    const demoCashFloat = await adminService.getCashFloatRequests(
      {},
      undefined,
      'Lusaka Central Express Agency',
      { role: 'business_owner', authSource: 'local' }
    );
    expect(demoCashFloat.items.some((row) => row.reference === 'TB-CFR-5001')).toBe(true);

    const demoWallet = await adminService.getBusinessWallet('BIZ-LUS-001', {
      role: 'business_owner',
      authSource: 'local',
    });
    expect(demoWallet).not.toBeNull();
    expect(demoWallet?.currentBalance).toBeGreaterThan(0);

    const demoHistory = getAgentOperationalHistory(MOCK_AGENTS[0], { authSource: 'local' });
    expect(demoHistory.available).toBe(true);
    if (demoHistory.available) {
      expect(demoHistory.records.length).toBeGreaterThan(0);
    }

    expect(
      organizationService.getAgentCurrentBalance(demoOwner, 'TB-AGT-1024', 'Cash Balance')
    ).toBeGreaterThan(0);

    const liveWallet = await adminService.getBusinessWallet('BIZ-LUS-001', liveOwner);
    expect(liveWallet).toBeNull();
    expect(liveWallet).not.toBe(0);
  });
});
