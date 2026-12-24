import { describe, expect, it } from 'vitest';
import {
  isLiveFirebaseSession,
  LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE,
  LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE,
  refuseLiveFirebaseMockAgentHistoryRead,
  refuseLiveFirebaseMockBusinessWalletRead,
  refuseLiveFirebaseMockCustomerWalletRead,
  refuseLiveFirebaseMockFinancialMutation,
  refuseLiveFirebaseMockReconciliationRead,
  refuseLiveFirebaseMockWithdrawalRead,
} from './liveFinancialSession';

describe('isLiveFirebaseSession', () => {
  it('is true only when authSource is firebase', () => {
    expect(isLiveFirebaseSession({ authSource: 'firebase' })).toBe(true);
    expect(isLiveFirebaseSession({ authSource: 'local' })).toBe(false);
    expect(isLiveFirebaseSession(null)).toBe(false);
    expect(isLiveFirebaseSession(undefined)).toBe(false);
  });
});

describe('refuseLiveFirebaseMockFinancialMutation', () => {
  it('blocks Firebase sessions with live-portal wording', () => {
    const blocked = refuseLiveFirebaseMockFinancialMutation({
      authSource: 'firebase',
    });
    expect(blocked).toEqual({
      success: false,
      error: LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE,
    });
    expect(blocked?.error).toMatch(/Not available in the live portal/i);
  });

  it('allows local demo sessions through', () => {
    expect(
      refuseLiveFirebaseMockFinancialMutation({ authSource: 'local' })
    ).toBeNull();
    expect(refuseLiveFirebaseMockFinancialMutation(null)).toBeNull();
  });
});

describe('refuseLiveFirebaseMockWithdrawalRead', () => {
  it('blocks mock Customer Withdrawal reads for any live Firebase session', () => {
    expect(
      refuseLiveFirebaseMockWithdrawalRead({ authSource: 'firebase' })
    ).toEqual({
      blocked: true,
      error: LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE,
    });
    expect(LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE).toMatch(
      /Customer Wallet Credit/i
    );
    expect(LIVE_PORTAL_MOCK_WITHDRAWAL_READ_BLOCKED_MESSAGE).not.toMatch(
      /approve|payout write/i
    );
  });

  it('allows local demo sessions through', () => {
    expect(
      refuseLiveFirebaseMockWithdrawalRead({ authSource: 'local' })
    ).toBeNull();
    expect(refuseLiveFirebaseMockWithdrawalRead(null)).toBeNull();
  });
});

describe('refuseLiveFirebaseMockCustomerWalletRead', () => {
  it('blocks mock Customer Wallet directory reads for live Firebase sessions', () => {
    expect(
      refuseLiveFirebaseMockCustomerWalletRead({ authSource: 'firebase' })
    ).toEqual({
      blocked: true,
      error: LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE,
    });
    expect(LIVE_PORTAL_MOCK_CUSTOMER_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /Credit Customer Wallet/i
    );
  });

  it('allows local demo sessions through', () => {
    expect(
      refuseLiveFirebaseMockCustomerWalletRead({ authSource: 'local' })
    ).toBeNull();
    expect(refuseLiveFirebaseMockCustomerWalletRead(null)).toBeNull();
  });
});

describe('refuseLiveFirebaseMockBusinessWalletRead', () => {
  it('blocks mock Business/Global Wallet reads for live Firebase sessions', () => {
    expect(
      refuseLiveFirebaseMockBusinessWalletRead({ authSource: 'firebase' })
    ).toEqual({
      blocked: true,
      error: LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE,
    });
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /getAdminBusinessWalletSummary/i
    );
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /listAdminBusinessWallets/i
    );
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /listAdminBusinessWalletLedger/i
    );
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).not.toMatch(
      /no authoritative Firebase business-wallet directory/i
    );
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /Credit Customer Wallet/i
    );
    expect(LIVE_PORTAL_MOCK_BUSINESS_WALLET_READ_BLOCKED_MESSAGE).toMatch(
      /do not infer Owner wallet scope from a URL/i
    );
  });

  it('allows local demo sessions through', () => {
    expect(
      refuseLiveFirebaseMockBusinessWalletRead({ authSource: 'local' })
    ).toBeNull();
    expect(refuseLiveFirebaseMockBusinessWalletRead(null)).toBeNull();
  });
});

describe('refuseLiveFirebaseMockReconciliationRead', () => {
  it('blocks mock reconciliation reads for live Firebase sessions', () => {
    expect(
      refuseLiveFirebaseMockReconciliationRead({ authSource: 'firebase' })
    ).toEqual({
      blocked: true,
      error: LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE,
    });
    expect(LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE).toMatch(
      /getAdminBusinessWalletSummary/i
    );
    expect(LIVE_PORTAL_MOCK_RECONCILIATION_READ_BLOCKED_MESSAGE).toMatch(
      /not a reconciled ledger/i
    );
  });

  it('allows local demo sessions through', () => {
    expect(
      refuseLiveFirebaseMockReconciliationRead({ authSource: 'local' })
    ).toBeNull();
    expect(refuseLiveFirebaseMockReconciliationRead(null)).toBeNull();
  });
});

describe('refuseLiveFirebaseMockAgentHistoryRead', () => {
  it('blocks mock Agent history for any live Firebase session', () => {
    expect(
      refuseLiveFirebaseMockAgentHistoryRead({ authSource: 'firebase' })
    ).toEqual({
      blocked: true,
      error: LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE,
    });
    expect(LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE).toMatch(
      /no scoped Agent-history Firebase contract/i
    );
    expect(LIVE_PORTAL_MOCK_AGENT_HISTORY_BLOCKED_MESSAGE).toMatch(
      /Do not infer/i
    );
  });

  it('allows local demo sessions through', () => {
    expect(
      refuseLiveFirebaseMockAgentHistoryRead({ authSource: 'local' })
    ).toBeNull();
    expect(refuseLiveFirebaseMockAgentHistoryRead(null)).toBeNull();
  });
});
