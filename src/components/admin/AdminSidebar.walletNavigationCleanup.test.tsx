/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/mockAdminService', () => ({
  adminService: {
    getCashFloatStatusSummary: vi.fn(async () => ({
      pendingReview: 5,
    })),
    getWithdrawalStatusSummary: vi.fn(async () => ({ pendingReview: 9 })),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../../services/businessOnboardingService', () => ({
  businessOnboardingService: {
    getSummary: () => ({ attentionCount: 3 }),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminSidebar } from './AdminSidebar';

afterEach(() => {
  cleanup();
});

function renderSidebar(isMobileOpen: boolean) {
  return render(
    <MemoryRouter initialEntries={['/super-admin/wallets/customers']}>
      <AdminSidebar
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => undefined}
      />
    </MemoryRouter>
  );
}

function walletNavText(container: HTMLElement): string {
  return container.textContent || '';
}

describe('AdminSidebar wallet navigation cleanup', () => {
  it('hides deferred live Super Admin wallet items on desktop and keeps approved order', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
    };
    const { container } = renderSidebar(false);
    const text = walletNavText(container);

    expect(text).toContain('Customer Wallets');
    expect(text).toContain('Credit Customer Wallet');
    expect(text).toContain('Business Global Wallets');
    expect(text).toContain('Wallet Ledger');
    expect(text).not.toContain('Wallet Funding');
    expect(text).not.toContain('Customer Withdrawals');
    expect(text).not.toContain('Wallet Funding (Unavailable)');
    expect(text).not.toContain('Customer Withdrawals (Unavailable)');

    const labels = [
      'Customer Wallets',
      'Credit Customer Wallet',
      'Business Global Wallets',
      'Wallet Ledger',
    ];
    const positions = labels.map((label) => text.indexOf(label));
    expect(positions.every((value) => value >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('matches desktop live Super Admin availability in mobile navigation', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
    };
    const { container } = renderSidebar(true);
    const text = walletNavText(container);

    expect(screen.getAllByText('Customer Wallets').length).toBeGreaterThan(0);
    expect(text).toContain('Credit Customer Wallet');
    expect(text).toContain('Business Global Wallets');
    expect(text).toContain('Wallet Ledger');
    expect(text).not.toContain('Wallet Funding');
    expect(text).not.toContain('Customer Withdrawals');
  });

  it('keeps demo Super Admin Wallet Funding and Customer Withdrawals visible', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    const { container } = renderSidebar(false);
    const text = walletNavText(container);

    expect(text).toContain('Wallet Funding');
    expect(text).toContain('Customer Withdrawals');
  });
});
