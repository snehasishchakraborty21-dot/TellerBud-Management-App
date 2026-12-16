/** @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE } from '../auth/liveFinancialSession';
import { adminService } from './mockAdminService';
import { customerWalletService } from './customerWalletService';
import { updateBusinessWalletState } from '../data/mockBusinessWalletData';
import { organizationService } from './organizationService';
import type { AuthenticatedUser } from '../types/auth';

const firebaseSession = { authSource: 'firebase' as const };
const localSession = { authSource: 'local' as const };

const localOwner: AuthenticatedUser = {
  uid: 'USR-BO-001',
  fullName: 'Chileshe Mwamba',
  email: 'chileshe.mwamba@lusakaagency.zm',
  role: 'business_owner',
  roleLabel: 'Business Owner',
  businessId: 'BIZ-LUS-001',
  businessName: 'Lusaka Central Express Agency',
  initials: 'CM',
  accountStatus: 'Active',
  authSource: 'local',
};

describe('mock financial mutators — live Firebase hard block', () => {
  it('refuses customer withdrawal status updates for Firebase sessions', async () => {
    const before = await adminService.getCustomerWithdrawals();
    const sample = before.items[0];
    expect(sample).toBeTruthy();

    const res = await adminService.updateWithdrawalStatus(
      sample.reference,
      'Approved',
      'Admin',
      sample.status,
      undefined,
      firebaseSession
    );

    expect(res.success).toBe(false);
    expect(res.error).toBe(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE);

    const after = await adminService.getCustomerWithdrawalByReference(
      sample.reference
    );
    expect(after?.status).toBe(sample.status);
    expect(after?.history?.length).toBe(sample.history?.length);
  });

  it('refuses funding submit + webhook simulate for Firebase sessions', async () => {
    const submit = await adminService.submitGlobalWalletFunding({
      provider: 'MTN Mobile Money',
      phoneNumber: '+260971234567',
      amount: 100,
      session: firebaseSession,
    });
    expect(submit.success).toBe(false);
    expect(submit.error).toBe(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE);
    expect(submit.activity).toBeUndefined();

    const webhook = await adminService.verifyFundingWebhook(
      'TB-FND-DOES-NOT-EXIST',
      firebaseSession
    );
    expect(webhook.success).toBe(false);
    expect(webhook.error).toBe(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE);
  });

  it('refuses global wallet withdrawal submit + mark paid for Firebase sessions', async () => {
    const submit = await adminService.submitGlobalWalletWithdrawal({
      provider: 'Airtel Money',
      destinationNumber: '+260971234567',
      amount: 50,
      session: firebaseSession,
    });
    expect(submit.success).toBe(false);
    expect(submit.error).toBe(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE);

    const paid = await adminService.markWithdrawalAsPaid(
      'TB-WDL-DOES-NOT-EXIST',
      firebaseSession
    );
    expect(paid.success).toBe(false);
    expect(paid.error).toBe(LIVE_PORTAL_MOCK_FINANCIAL_BLOCKED_MESSAGE);
  });

  it('refuses customer wallet suspend/reactivate for Firebase sessions', () => {
    const wallets = customerWalletService.getWallets();
    const sample = wallets.find((w) => w.walletState === 'Active') || wallets[0];
    expect(sample).toBeTruthy();

    const suspended = customerWalletService.suspendWallet(
      sample.walletId,
      'test',
      'Admin',
      firebaseSession
    );
    expect(suspended).toBe(false);
    expect(
      customerWalletService.getWalletById(sample.walletId)?.walletState
    ).toBe(sample.walletState);
  });

  it('refuses business wallet suspend/reactivate for Firebase sessions', () => {
    const updated = updateBusinessWalletState(
      'TB-BWL-000002',
      'Suspended',
      'Admin',
      'test',
      firebaseSession
    );
    expect(updated).toBeNull();
  });

  it('refuses balance adjustment for Firebase Owner sessions (18R continuity)', () => {
    const firebaseOwner: AuthenticatedUser = {
      ...localOwner,
      authSource: 'firebase',
    };
    const res = organizationService.createBalanceAdjustment(firebaseOwner, {
      staffUserId: 'TB-AGT-1024',
      balanceType: 'Cash Balance',
      direction: 'Increase',
      amount: 10,
      reason: 'should not persist',
    });
    expect(res.success).toBe(false);
    expect(res.adjustment).toBeUndefined();
  });
});

describe('mock financial mutators — local demo remains available', () => {
  it('allows local demo Owner to submit global wallet funding', async () => {
    const res = await adminService.submitGlobalWalletFunding({
      provider: 'MTN Mobile Money',
      phoneNumber: '+260971234567',
      amount: 125,
      actorName: localOwner.fullName,
      session: localSession,
    });
    expect(res.success).toBe(true);
    expect(res.activity?.status).toBe('Pending');
    expect(res.activity?.credit).toBe(125);
  });

  it('allows local demo Owner to create a balance adjustment', () => {
    const agents = organizationService
      .getUsers(localOwner)
      .filter((u) => u.role === 'agent');
    expect(agents.length).toBeGreaterThan(0);

    const res = organizationService.createBalanceAdjustment(localOwner, {
      staffUserId: agents[0].id,
      balanceType: 'Cash Balance',
      direction: 'Increase',
      amount: 12.25,
      reason: 'Step 18S demo retention check',
      idempotencyKey: `18s-demo-${Date.now()}`,
    });
    expect(res.success).toBe(true);
    expect(res.adjustment?.amount).toBe(12.25);
  });
});
