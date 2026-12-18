import { describe, expect, it } from 'vitest';
import {
  applyLiveBusinessOwnerNavigation,
  BUSINESS_OWNER_NAVIGATION_CONFIG,
  getNavigationConfigForRole,
} from './navigation';

describe('live Business Owner Cash Pickup navigation', () => {
  it('relabels Live Operations to Assigned Cash Pickup without fabricated badge', () => {
    const live = applyLiveBusinessOwnerNavigation(
      BUSINESS_OWNER_NAVIGATION_CONFIG
    );
    const item = live
      .flatMap((g) => g.items)
      .find((i) => i.id === 'live-operations');
    expect(item?.label).toBe('Assigned Cash Pickup');
    expect(item?.badge).toBeUndefined();
    expect(item?.path).toBe('/business-owner/operations/live');
  });

  it('applies live overrides for Firebase Owners and keeps demo label for local', () => {
    const firebaseNav = getNavigationConfigForRole(
      'business_owner',
      false,
      'firebase'
    );
    const liveItem = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'live-operations');
    expect(liveItem?.label).toBe('Assigned Cash Pickup');

    const liveChat = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'chat-report');
    expect(liveChat?.label).toBe('Cash Pickup Conversations');

    const liveWalkIn = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'mobile-money-transactions');
    expect(liveWalkIn?.label).toBe('Agent-Reported Walk-In Activity');
    expect(liveWalkIn?.path).toBe('/business-owner/walk-in-transactions');

    const liveAllTxn = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'all-transactions');
    expect(liveAllTxn?.label).toBe('Completed Transactions');
    expect(liveAllTxn?.path).toBe('/business-owner/transactions/all');

    const livePeer = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'agent-to-agent-liquidity');
    expect(livePeer?.label).toBe('Completed Agent Liquidity');

    const liveCharges = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'charges-commissions');
    expect(liveCharges?.label).toBe('Charges & Revenue (Unavailable)');

    const liveGlobalWallet = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'global-wallet');
    expect(liveGlobalWallet?.label).toBe('Global Wallet (Unavailable)');
    expect(liveGlobalWallet?.badge).toBeUndefined();

    const liveWalletLedger = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'wallet-ledger');
    expect(liveWalletLedger?.label).toBe('Wallet Ledger (Unavailable)');
    expect(liveWalletLedger?.badge).toBeUndefined();

    const demoNav = getNavigationConfigForRole(
      'business_owner',
      false,
      'local'
    );
    const demoItem = demoNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'live-operations');
    expect(demoItem?.label).toBe('Live Operations');
    expect(demoItem?.badge).toBe(4);

    const demoChat = demoNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'chat-report');
    expect(demoChat?.label).toBe('Chat Report');

    const demoMm = demoNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'mobile-money-transactions');
    expect(demoMm?.label).toBe('Mobile Money Transactions');
    expect(demoMm?.path).toBe('/business-owner/mobile-money-transactions');

    expect(
      demoNav.flatMap((g) => g.items).find((i) => i.id === 'global-wallet')
        ?.label
    ).toBe('Global Wallet');
    expect(
      demoNav.flatMap((g) => g.items).find((i) => i.id === 'wallet-ledger')
        ?.label
    ).toBe('Wallet Ledger');

    const liveAdj = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'balance-adjustments');
    expect(liveAdj?.label).toBe('Balance Adjustments (Unavailable)');
    expect(liveAdj?.badge).toBeUndefined();
    expect(
      demoNav.flatMap((g) => g.items).find((i) => i.id === 'balance-adjustments')
        ?.label
    ).toBe('Balance Adjustments');

    const liveProfile = firebaseNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'business-profile');
    expect(liveProfile?.label).toBe('Business Profile');
    expect(liveProfile?.badge).toBeUndefined();
    expect(liveProfile?.path).toBe(
      '/business-owner/people/business-profile'
    );
    expect(
      demoNav.flatMap((g) => g.items).find((i) => i.id === 'business-profile')
        ?.label
    ).toBe('Business Profile');
  });

  it('keeps Chat Report stripped for Business Admin and does not grant Owner chat nav as live', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const chat = baNav.flatMap((g) => g.items).find((i) => i.id === 'chat-report');
    expect(chat).toBeUndefined();
  });

  it('labels Assigned Cash Pickup live for Firebase Business Admin', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const liveOps = baNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'live-operations');
    expect(liveOps?.label).toBe('Assigned Cash Pickup');
    expect(liveOps?.badge).toBeUndefined();
    expect(liveOps?.path).toBe('/business-owner/operations/live');

    const demoBa = getNavigationConfigForRole(
      'business_admin',
      false,
      'local'
    );
    expect(
      demoBa.flatMap((g) => g.items).find((i) => i.id === 'live-operations')
        ?.label
    ).toBe('Live Operations');
  });

  it('labels Agents live for Firebase Business Admin after BA roster wiring', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const agents = baNav.flatMap((g) => g.items).find((i) => i.id === 'agents');
    expect(agents?.label).toBe('Agents');
    expect(agents?.badge).toBeUndefined();
    expect(agents?.path).toBe('/business-owner/agents');

    const demoBa = getNavigationConfigForRole(
      'business_admin',
      false,
      'local'
    );
    expect(
      demoBa.flatMap((g) => g.items).find((i) => i.id === 'agents')?.label
    ).toBe('Agents');
  });

  it('labels Attendance & End-of-Day live for Firebase Business Admin', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const attendance = baNav
      .flatMap((g) => g.items)
      .find((i) => i.id === 'attendance-end-of-day');
    expect(attendance?.label).toBe('Attendance & End-of-Day');
    expect(attendance?.path).toBe('/business-owner/people/attendance');
    expect(attendance?.badge).toBeUndefined();

    const demoBa = getNavigationConfigForRole(
      'business_admin',
      false,
      'local'
    );
    expect(
      demoBa
        .flatMap((g) => g.items)
        .find((i) => i.id === 'attendance-end-of-day')?.label
    ).toBe('Attendance & End-of-Day');
  });

  it('labels Staff Directory and Stores & Booths live for Firebase BA; Devices stay unavailable', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const items = baNav.flatMap((g) => g.items);
    expect(items.find((i) => i.id === 'users-roles')?.label).toBe(
      'Staff Directory'
    );
    expect(items.find((i) => i.id === 'stores-booths')?.label).toBe(
      'Stores & Booths'
    );
    expect(items.find((i) => i.id === 'device-management')?.label).toBe(
      'Device Management'
    );
    expect(items.find((i) => i.id === 'agent-cash-float-requests')?.label).toBe(
      'Cash / Float Requests'
    );

    const demoBa = getNavigationConfigForRole(
      'business_admin',
      false,
      'local'
    );
    const demoItems = demoBa.flatMap((g) => g.items);
    expect(demoItems.find((i) => i.id === 'users-roles')?.label).toBe(
      'Users & Roles'
    );
    expect(demoItems.find((i) => i.id === 'stores-booths')?.label).toBe(
      'Stores & Booths'
    );
    expect(
      demoItems.find((i) => i.id === 'agent-cash-float-requests')?.label
    ).toBe('Cash / Float Requests');
  });

  it('labels Walk-In and Completed Transactions live for BA; MM settlement and Charges stay unavailable', () => {
    const baNav = getNavigationConfigForRole(
      'business_admin',
      false,
      'firebase'
    );
    const items = baNav.flatMap((g) => g.items);
    const walkIn = items.find((i) => i.id === 'mobile-money-transactions');
    expect(walkIn?.label).toBe('Agent-Reported Walk-In Activity');
    expect(walkIn?.path).toBe('/business-owner/walk-in-transactions');
    expect(items.find((i) => i.id === 'all-transactions')?.label).toBe(
      'Completed Transactions'
    );
    expect(items.find((i) => i.id === 'all-transactions')?.path).toBe(
      '/business-owner/transactions/all'
    );
    expect(items.find((i) => i.id === 'agent-to-agent-liquidity')?.label).toBe(
      'Agent-to-Agent Liquidity'
    );
    expect(items.find((i) => i.id === 'charges-commissions')?.label).toBe(
      'Charges & Revenue (Unavailable)'
    );
    expect(items.find((i) => i.id === 'notifications')?.label).toBe(
      'Notifications'
    );

    const demoBa = getNavigationConfigForRole(
      'business_admin',
      false,
      'local'
    );
    const demoItems = demoBa.flatMap((g) => g.items);
    expect(demoItems.find((i) => i.id === 'mobile-money-transactions')?.label).toBe(
      'Mobile Money Transactions'
    );
    expect(demoItems.find((i) => i.id === 'all-transactions')?.label).toBe(
      'All Transactions'
    );
    expect(demoItems.find((i) => i.id === 'notifications')?.label).toBe(
      'Notifications'
    );
  });
});
