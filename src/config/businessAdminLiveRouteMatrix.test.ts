/**
 * Business Admin live route matrix.
 * Every Firebase BA-visible nav destination must be Unavailable (no BA callable)
 * or Live (named BA-authorized contract). Dashboard summary, Agents, Attendance,
 * Walk-In, Staff, Stores & Booths, Devices, Business Profile, Completed
 * Transactions, Assigned Cash Pickup, Cash / Float Requests, and Agent-to-Agent
 * Liquidity monitoring and Transaction Verification & Disputes are Live.
 */
import { describe, expect, it } from 'vitest';
import { getNavigationConfigForRole } from './navigation';

type MatrixStatus = 'Live' | 'Unavailable';

const LIVE_BA_ROUTE_MATRIX: Array<{
  id: string;
  status: MatrixStatus;
  contractOrMissing: string;
  expectedLabel: string;
}> = [
  {
    id: 'dashboard-home',
    status: 'Live',
    contractOrMissing:
      'getBusinessAdminDashboardSummary / getBusinessAdminWalletSummary (revenue/online Agents/MM settlement/financial EOD remain unavailable)',
    expectedLabel: 'Dashboard',
  },
  {
    id: 'live-operations',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminCashPickupRequests / getBusinessAdminCashPickupRequest',
    expectedLabel: 'Assigned Cash Pickup',
  },
  {
    id: 'transaction-verification-disputes',
    status: 'Live',
    contractOrMissing:
      'listCashPickupDisputes / getCashPickupDispute / getCashPickupDisputeCounts / resolveCashPickupDispute / reauthorizeCashPickupCashExchange and related administrative dispute callables',
    expectedLabel: 'Transaction Verification & Disputes',
  },
  {
    id: 'agent-cash-float-requests',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminCashFloatRequests / getBusinessAdminCashFloatRequest (Approve/Reject/Report Fulfilment remain Owner-only)',
    expectedLabel: 'Cash / Float Requests',
  },
  {
    id: 'agent-to-agent-liquidity',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminPeerCashFloatRequests / getBusinessAdminPeerCashFloatRequest (read-only monitoring; Completed Agent Liquidity tab remains separate)',
    expectedLabel: 'Agent-to-Agent Liquidity',
  },
  {
    id: 'mobile-money-transactions',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminWalkInRecords / getBusinessAdminWalkInRecord (Mobile Money settlement remains unavailable)',
    expectedLabel: 'Agent-Reported Walk-In Activity',
  },
  {
    id: 'all-transactions',
    status: 'Live',
    contractOrMissing:
      'list/getBusinessAdminCashPickupTransactions / list/getBusinessAdminCompletedPeerCashFloat / list/getBusinessAdminCompletedCashFloatTransactions (Mobile Money settlement and Charges & Revenue remain unavailable)',
    expectedLabel: 'Completed Transactions',
  },
  {
    id: 'agents',
    status: 'Live',
    contractOrMissing: 'listBusinessAdminAgents / getBusinessAdminAgent',
    expectedLabel: 'Agents',
  },
  {
    id: 'attendance-end-of-day',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminAgentWorkShifts / getBusinessAdminAgentWorkShift (EOD tab remains unavailable)',
    expectedLabel: 'Attendance & End-of-Day',
  },
  {
    id: 'business-profile',
    status: 'Live',
    contractOrMissing:
      'getBusinessAdminBusinessProfile (read-only; updateBusinessProfile remains unavailable)',
    expectedLabel: 'Business Profile',
  },
  {
    id: 'stores-booths',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminStores / getBusinessAdminStore / listBusinessAdminBooths / getBusinessAdminBooth',
    expectedLabel: 'Stores & Booths',
  },
  {
    id: 'users-roles',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminStaff / getBusinessAdminStaff / createBusinessAdminAgentStaff (Create Agent; BA staff create and BA Auth provision remain unavailable) / updateBusinessAdminAgentStaff (Edit Agent name/contact) / setBusinessAdminAgentStaffStatus (Activate/Deactivate only; Suspended not a BA transition) / resetBusinessAdminAgentStaffPasscode (admin four-digit reset; never returns passcode) / assignBusinessAdminStaffToBooth (Assign/Change Booth for Active Agents; Unassign, role change, deletion, and BA staff Auth provision remain unavailable) / provisionBusinessAdminAgentAuth (Provision Agent Account for Active unprovisioned Agents; { staffId } only)',
    expectedLabel: 'Staff Directory',
  },
  {
    id: 'device-management',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminDevices / getBusinessAdminDevice / assignBusinessAdminDeviceToAgent / reassignBusinessAdminDeviceToAgent / unmapBusinessAdminDevice (register, maintenance/status change, decommission, and delete remain unavailable)',
    expectedLabel: 'Device Management',
  },
  {
    id: 'global-wallet',
    status: 'Live',
    contractOrMissing: 'getBusinessAdminWalletSummary',
    expectedLabel: 'Global Wallet',
  },
  {
    id: 'wallet-ledger',
    status: 'Live',
    contractOrMissing: 'listBusinessAdminWalletLedger',
    expectedLabel: 'Wallet Ledger',
  },
  {
    id: 'charges-commissions',
    status: 'Unavailable',
    contractOrMissing: 'No BA Charges & Revenue callable',
    expectedLabel: 'Charges & Revenue (Unavailable)',
  },
  {
    id: 'notifications',
    status: 'Live',
    contractOrMissing:
      'listBusinessAdminNotifications / markBusinessAdminNotificationRead',
    expectedLabel: 'Notifications',
  },
];

describe('Firebase Business Admin live route matrix', () => {
  it('covers every BA-visible nav item with Unavailable (or Live) honesty', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const items = baNav.flatMap((g) => g.items);
    const ids = items.map((i) => i.id).sort();
    const matrixIds = LIVE_BA_ROUTE_MATRIX.map((m) => m.id).sort();

    expect(ids).toEqual(matrixIds);

    for (const row of LIVE_BA_ROUTE_MATRIX) {
      const item = items.find((i) => i.id === row.id);
      expect(item, row.id).toBeTruthy();
      expect(item!.label).toBe(row.expectedLabel);
      if (row.status === 'Unavailable') {
        expect(item!.label).toMatch(/\(Unavailable\)$/);
      }
      expect(item!.badge).toBeUndefined();
    }

    const liveRows = LIVE_BA_ROUTE_MATRIX.filter((r) => r.status === 'Live');
    expect(liveRows.map((r) => r.id).sort()).toEqual([
      'agent-cash-float-requests',
      'agent-to-agent-liquidity',
      'agents',
      'all-transactions',
      'attendance-end-of-day',
      'business-profile',
      'dashboard-home',
      'device-management',
      'global-wallet',
      'live-operations',
      'mobile-money-transactions',
      'notifications',
      'stores-booths',
      'transaction-verification-disputes',
      'users-roles',
      'wallet-ledger',
    ]);
  });

  it('keeps demo BA nav labels live-looking for local sessions', () => {
    const demo = getNavigationConfigForRole(
      'business_admin',
      false,
      'local'
    );
    const items = demo.flatMap((g) => g.items);
    expect(items.find((i) => i.id === 'notifications')?.label).toBe(
      'Notifications'
    );
    expect(items.find((i) => i.id === 'agents')?.label).toBe('Agents');
    expect(items.find((i) => i.id === 'chat-report')).toBeUndefined();
    expect(items.find((i) => i.id === 'balance-adjustments')).toBeUndefined();
  });
});
