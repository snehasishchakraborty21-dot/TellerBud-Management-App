import { describe, expect, it } from 'vitest';
import type { AuthenticatedUser } from '../types/auth';
import {
  isLiveFirebaseBusinessAdminSession,
  isLiveFirebaseBusinessOwnerSession,
  isLiveFirebaseOwnerPortalSession,
  LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_ATTENDANCE_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_CHAT_REPORT_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_LIVE_OPS_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_NOTIFICATIONS_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_WALK_IN_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_CASH_FLOAT_BLOCKED_MESSAGE,
  refuseLiveBaMockNotificationsRead,
  isLiveBaUnavailableActionUrl,
  sanitizeLiveBaNotificationActionUrl,
  LIVE_OWNER_MOCK_AGENTS_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_ATTENDANCE_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_LIVE_OPS_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_WALK_IN_BLOCKED_MESSAGE,
  refuseLiveBaMockOrganizationDirectoryRead,
  refuseLiveOwnerMockAgentsRead,
  refuseLiveOwnerMockAgentLiquidityRead,
  refuseLiveOwnerMockAllTransactionsRead,
  refuseLiveOwnerMockAttendanceRead,
  refuseLiveOwnerMockCashFloatRead,
  LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE,
  LIVE_BA_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
  refuseLiveOwnerMockBalanceAdjustmentRead,
  refuseLiveOwnerMockBusinessProfileRead,
  refuseLiveOwnerMockChargesRead,
  refuseLiveOwnerMockChatReportRead,
  refuseLiveOwnerMockLiveOpsRead,
  refuseLiveOwnerMockMobileMoneyRead,
  refuseLiveOwnerMockMutation,
  refuseLiveOwnerMockWalkInRead,
  LIVE_OWNER_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
  LIVE_OWNER_MOCK_CHARGES_BLOCKED_MESSAGE,
} from './liveOwnerSession';

function actor(
  partial: Partial<AuthenticatedUser> & Pick<AuthenticatedUser, 'role' | 'authSource'>
): AuthenticatedUser {
  return {
    uid: 'uid-1',
    fullName: 'Test User',
    email: 'test@example.com',
    roleLabel: partial.role,
    initials: 'TU',
    accountStatus: 'Active',
    businessId: 'BIZ-LUS-001',
    ...partial,
  };
}

describe('isLiveFirebaseOwnerPortalSession', () => {
  it('is true for Firebase Business Owner and Business Admin', () => {
    expect(
      isLiveFirebaseOwnerPortalSession(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBe(true);
    expect(
      isLiveFirebaseOwnerPortalSession(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toBe(true);
  });

  it('is false for local demo Owner/Admin and Firebase Super Admin', () => {
    expect(
      isLiveFirebaseOwnerPortalSession(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBe(false);
    expect(
      isLiveFirebaseOwnerPortalSession(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBe(false);
    expect(
      isLiveFirebaseOwnerPortalSession(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBe(false);
    expect(isLiveFirebaseOwnerPortalSession(null)).toBe(false);
  });
});

describe('refuseLiveOwnerMockMutation', () => {
  it('blocks live Firebase Owner portal sessions with honest wording', () => {
    const blocked = refuseLiveOwnerMockMutation(
      actor({ role: 'business_owner', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      success: false,
      error: LIVE_OWNER_MOCK_MUTATION_BLOCKED_MESSAGE,
    });
    expect(blocked?.error).toMatch(/not connected to Firebase/i);
  });

  it('allows local demo Owner and Firebase Super Admin through', () => {
    expect(
      refuseLiveOwnerMockMutation(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockMutation(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('isLiveFirebaseBusinessOwnerSession / refuseLiveOwnerMockLiveOpsRead', () => {
  it('is true only for Firebase Business Owners', () => {
    expect(
      isLiveFirebaseBusinessOwnerSession(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBe(true);
    expect(
      isLiveFirebaseBusinessOwnerSession(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toBe(false);
    expect(
      isLiveFirebaseBusinessOwnerSession(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBe(false);
  });

  it('blocks mock Live Ops reads for live Firebase Owners', () => {
    const blocked = refuseLiveOwnerMockLiveOpsRead(
      actor({ role: 'business_owner', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_LIVE_OPS_BLOCKED_MESSAGE,
    });
    expect(blocked?.error).toMatch(/Assigned Cash Pickup/i);
  });

  it('blocks mock Live Ops reads for live Firebase Business Admins', () => {
    expect(
      refuseLiveOwnerMockLiveOpsRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_LIVE_OPS_BLOCKED_MESSAGE,
    });
  });

  it('allows demo Owner and Super Admin mock Live Ops reads', () => {
    expect(
      refuseLiveOwnerMockLiveOpsRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockLiveOpsRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('isLiveFirebaseBusinessAdminSession / refuseLiveOwnerMockAgentsRead', () => {
  it('is true only for Firebase Business Admins', () => {
    expect(
      isLiveFirebaseBusinessAdminSession(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toBe(true);
    expect(
      isLiveFirebaseBusinessAdminSession(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBe(false);
    expect(
      isLiveFirebaseBusinessAdminSession(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBe(false);
  });

  it('blocks mock Agents reads for live Firebase Owners', () => {
    const blocked = refuseLiveOwnerMockAgentsRead(
      actor({ role: 'business_owner', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_AGENTS_BLOCKED_MESSAGE,
    });
  });

  it('blocks mock Agents reads for live Firebase Business Admins', () => {
    const blocked = refuseLiveOwnerMockAgentsRead(
      actor({ role: 'business_admin', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE,
    });
    expect(LIVE_BA_MOCK_AGENTS_BLOCKED_MESSAGE).toMatch(
      /Firebase Business Admin Agent roster/i
    );
  });

  it('allows demo Owner and demo BA mock Agents reads', () => {
    expect(
      refuseLiveOwnerMockAgentsRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockAgentsRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockAttendanceRead', () => {
  it('blocks mock Attendance/EOD for live Firebase Owners', () => {
    expect(
      refuseLiveOwnerMockAttendanceRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_ATTENDANCE_BLOCKED_MESSAGE,
    });
  });

  it('blocks mock Attendance/EOD for live Firebase Business Admins', () => {
    expect(
      refuseLiveOwnerMockAttendanceRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_ATTENDANCE_BLOCKED_MESSAGE,
    });
    expect(LIVE_BA_MOCK_ATTENDANCE_BLOCKED_MESSAGE).toMatch(
      /Firebase Business Admin Attendance shifts/i
    );
    expect(LIVE_BA_MOCK_ATTENDANCE_BLOCKED_MESSAGE).toMatch(
      /Cash End-of-Day reconciliation is not available/i
    );
  });

  it('allows demo Owner and demo BA mock Attendance/EOD', () => {
    expect(
      refuseLiveOwnerMockAttendanceRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockAttendanceRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockCashFloatRead', () => {
  it('blocks mock Cash/Float for live Firebase Owners and Business Admins', () => {
    expect(
      refuseLiveOwnerMockCashFloatRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_CASH_FLOAT_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveOwnerMockCashFloatRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE,
    });
    expect(LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE).toMatch(
      /Mock Cash \/ Float request data is not available in a live Business Admin session/i
    );
    expect(LIVE_BA_MOCK_CASH_FLOAT_BLOCKED_MESSAGE).toMatch(
      /Owner approve, reject, and Report Fulfilment/i
    );
  });

  it('allows demo Owner and demo BA mock Cash/Float reads', () => {
    expect(
      refuseLiveOwnerMockCashFloatRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockCashFloatRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveBaMockOrganizationDirectoryRead', () => {
  it('blocks mock org directory for live Firebase Business Admins only', () => {
    expect(
      refuseLiveBaMockOrganizationDirectoryRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE,
    });
    expect(LIVE_BA_MOCK_ORG_DIRECTORY_BLOCKED_MESSAGE).toMatch(
      /Staff Directory, Stores & Booths, and Device Management/i
    );
    expect(
      refuseLiveBaMockOrganizationDirectoryRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBeNull();
    expect(
      refuseLiveBaMockOrganizationDirectoryRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
  });
});

describe('sanitizeLiveBaNotificationActionUrl', () => {
  it('strips unavailable EOD/Walk-In settlement/CF commission/Balance Adjustment/profile edit URLs', () => {
    for (const url of [
      '/business-owner/attendance-end-of-day?tab=eod',
      '/business-owner/people/attendance?tab=end-of-day',
      '/business-owner/attendance-end-of-day/end-of-day/TB-EOD-801',
      '/business-owner/people/attendance/end-of-day/TB-EOD-801',
      '/business-owner/organization/balance-adjustments',
      '/business-owner/business-profile/edit',
      '/business-owner/people/business-profile/edit',
      '/business-owner/mobile-money-transactions',
      '/business-owner/operations/walk-in',
      '/business-owner/transactions/commissions',
    ]) {
      expect(isLiveBaUnavailableActionUrl(url)).toBe(true);
      expect(sanitizeLiveBaNotificationActionUrl(url)).toBeNull();
    }
  });

  it('keeps live BA Agents, Attendance, Walk-In, Assigned Cash Pickup, Cash/Float Requests, Agent Liquidity, Devices, Business Profile, Completed Transactions, Staff, and Stores deep links actionable', () => {
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/operations/live')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl('/business-owner/operations/live')
    ).toBe('/business-owner/operations/live');
    expect(
      isLiveBaUnavailableActionUrl(
        '/business-owner/operations/cash-float-requests'
      )
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/operations/cash-float-requests/TB-CFR-5001'
      )
    ).toBe('/business-owner/operations/cash-float-requests/TB-CFR-5001');
    expect(
      isLiveBaUnavailableActionUrl(
        '/business-owner/operations/agent-to-agent-liquidity'
      )
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000001'
      )
    ).toBe(
      '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000001'
    );
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/organization/devices')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/organization/devices/TB-DEV-000001'
      )
    ).toBe('/business-owner/organization/devices/TB-DEV-000001');
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/people/business-profile')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/business-profile'
      )
    ).toBe('/business-owner/business-profile');
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/transactions/all')
    ).toBe(false);
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/transactions/all/req-1')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/transactions/all/req-1?source=peer_liquidity'
      )
    ).toBe('/business-owner/transactions/all/req-1?source=peer_liquidity');
    expect(isLiveBaUnavailableActionUrl('/business-owner/agents')).toBe(false);
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/agents/TB-AGT-000001')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl('/business-owner/agents/TB-AGT-000001')
    ).toBe('/business-owner/agents/TB-AGT-000001');
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/attendance-end-of-day')
    ).toBe(false);
    expect(
      isLiveBaUnavailableActionUrl(
        '/business-owner/attendance-end-of-day?tab=attendance'
      )
    ).toBe(false);
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/people/attendance')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/attendance-end-of-day/attendance/shift/TB-SHF-000001'
      )
    ).toBe(
      '/business-owner/attendance-end-of-day/attendance/shift/TB-SHF-000001'
    );
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/walk-in-transactions')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/walk-in-transactions/TB-WLK-000001'
      )
    ).toBe('/business-owner/walk-in-transactions/TB-WLK-000001');
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/organization/users')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/organization/users/TB-BAD-000001'
      )
    ).toBe('/business-owner/organization/users/TB-BAD-000001');
    expect(
      isLiveBaUnavailableActionUrl('/business-owner/organization/stores')
    ).toBe(false);
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/organization/stores/TB-STR-000001'
      )
    ).toBe('/business-owner/organization/stores/TB-STR-000001');
  });

  it('allows BA notifications inbox URL and strips wallet destinations', () => {
    expect(
      sanitizeLiveBaNotificationActionUrl(
        '/business-owner/communication/notifications'
      )
    ).toBe('/business-owner/communication/notifications');
    expect(
      sanitizeLiveBaNotificationActionUrl('/business-owner/wallets/global-wallet')
    ).toBeNull();
    expect(sanitizeLiveBaNotificationActionUrl(null)).toBeNull();
  });
});

describe('refuseLiveBaMockNotificationsRead', () => {
  it('blocks mock notifications for live Firebase Business Admins only', () => {
    expect(
      refuseLiveBaMockNotificationsRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_NOTIFICATIONS_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveBaMockNotificationsRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toBeNull();
    expect(
      refuseLiveBaMockNotificationsRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockChatReportRead', () => {
  it('blocks mock Chat Report reads for live Firebase Owners', () => {
    const blocked = refuseLiveOwnerMockChatReportRead(
      actor({ role: 'business_owner', authSource: 'firebase' })
    );
    expect(blocked).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_CHAT_REPORT_BLOCKED_MESSAGE,
    });
    expect(blocked?.error).toMatch(/Cash Pickup Conversations/i);
  });

  it('blocks mock Chat Report reads for live Firebase Business Admins', () => {
    expect(
      refuseLiveOwnerMockChatReportRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_CHAT_REPORT_BLOCKED_MESSAGE,
    });
  });

  it('allows demo Owner and Super Admin mock Chat Report reads', () => {
    expect(
      refuseLiveOwnerMockChatReportRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockChatReportRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockWalkInRead / Mobile Money', () => {
  it('blocks mock Walk-In and Mobile Money for live Firebase Owners', () => {
    expect(
      refuseLiveOwnerMockWalkInRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_WALK_IN_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveOwnerMockMobileMoneyRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
    });
  });

  it('blocks mock Walk-In and Mobile Money for live Firebase Business Admins', () => {
    expect(
      refuseLiveOwnerMockWalkInRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_WALK_IN_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveOwnerMockMobileMoneyRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_MOBILE_MONEY_BLOCKED_MESSAGE,
    });
  });

  it('allows demo Owner and Super Admin mock Walk-In / Mobile Money', () => {
    expect(
      refuseLiveOwnerMockWalkInRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockWalkInRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockMobileMoneyRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockAllTransactionsRead', () => {
  it('blocks mock All Transactions for live Firebase Owners and Business Admins', () => {
    expect(
      refuseLiveOwnerMockAllTransactionsRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveOwnerMockAllTransactionsRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_ALL_TRANSACTIONS_BLOCKED_MESSAGE,
    });
  });

  it('allows demo Owner and Super Admin mock All Transactions', () => {
    expect(
      refuseLiveOwnerMockAllTransactionsRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockAllTransactionsRead(
        actor({ role: 'business_admin', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockAllTransactionsRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockChargesRead', () => {
  it('blocks mock Charges for live Firebase Owner portal sessions', () => {
    expect(
      refuseLiveOwnerMockChargesRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_CHARGES_BLOCKED_MESSAGE,
    });
    expect(
      refuseLiveOwnerMockChargesRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_CHARGES_BLOCKED_MESSAGE,
    });
    expect(LIVE_OWNER_MOCK_CHARGES_BLOCKED_MESSAGE).toMatch(
      /not paid earnings/i
    );
  });

  it('allows demo Owner portal and does not apply to Super Admin', () => {
    expect(
      refuseLiveOwnerMockChargesRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockChargesRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockAgentLiquidityRead', () => {
  it('blocks mock Agent Liquidity for live Firebase Owners', () => {
    expect(
      refuseLiveOwnerMockAgentLiquidityRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
    });
  });

  it('blocks mock Agent Liquidity for live Firebase Business Admins', () => {
    expect(
      refuseLiveOwnerMockAgentLiquidityRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_AGENT_LIQUIDITY_BLOCKED_MESSAGE,
    });
  });

  it('allows demo Owner mock Agent Liquidity', () => {
    expect(
      refuseLiveOwnerMockAgentLiquidityRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockBalanceAdjustmentRead', () => {
  it('blocks mock Balance Adjustments for live Firebase Owner and Business Admin', () => {
    for (const role of ['business_owner', 'business_admin'] as const) {
      expect(
        refuseLiveOwnerMockBalanceAdjustmentRead(
          actor({ role, authSource: 'firebase' })
        )
      ).toEqual({
        blocked: true,
        error: LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE,
      });
    }
    expect(LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE).toMatch(
      /no authoritative Firebase staff balance-adjustment ledger/i
    );
    expect(LIVE_OWNER_MOCK_BALANCE_ADJUSTMENT_READ_BLOCKED_MESSAGE).toMatch(
      /Credit Customer Wallet/i
    );
  });

  it('allows demo Owner and does not apply to Super Admin', () => {
    expect(
      refuseLiveOwnerMockBalanceAdjustmentRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockBalanceAdjustmentRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});

describe('refuseLiveOwnerMockBusinessProfileRead', () => {
  it('blocks mock Business Profile for live Firebase Owner with Owner message', () => {
    expect(
      refuseLiveOwnerMockBusinessProfileRead(
        actor({ role: 'business_owner', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
    });
    expect(LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE).toMatch(
      /getBusinessOwnerBusinessProfile/i
    );
    expect(LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE).toMatch(
      /updateBusinessOwnerBusinessProfile/i
    );
    expect(LIVE_OWNER_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE).toMatch(
      /not used as a substitute profile/i
    );
  });

  it('blocks mock Business Profile for live Firebase BA with BA callable message', () => {
    expect(
      refuseLiveOwnerMockBusinessProfileRead(
        actor({ role: 'business_admin', authSource: 'firebase' })
      )
    ).toEqual({
      blocked: true,
      error: LIVE_BA_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE,
    });
    expect(LIVE_BA_MOCK_BUSINESS_PROFILE_BLOCKED_MESSAGE).toMatch(
      /getBusinessAdminBusinessProfile/i
    );
  });

  it('allows demo Owner and does not apply to Super Admin', () => {
    expect(
      refuseLiveOwnerMockBusinessProfileRead(
        actor({ role: 'business_owner', authSource: 'local' })
      )
    ).toBeNull();
    expect(
      refuseLiveOwnerMockBusinessProfileRead(
        actor({ role: 'super_admin', authSource: 'firebase' })
      )
    ).toBeNull();
  });
});
