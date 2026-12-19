/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockLookup = vi.fn();
const mockCredit = vi.fn();

vi.mock('../services/walletCreditService', () => ({
  walletCreditService: {
    lookupCustomerForWalletCredit: (...args: unknown[]) => mockLookup(...args),
    creditCustomerWallet: (...args: unknown[]) => mockCredit(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Admin',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminHeader } from '../components/admin/AdminHeader';
import { CreditCustomerWalletPage } from './CreditCustomerWalletPage';

function renderLiveCreditPageWithSharedHeader() {
  return render(
    <MemoryRouter
      initialEntries={['/super-admin/wallets/credit-customer-wallet']}
    >
      <AdminHeader
        pageTitle="Credit Customer Wallet"
        onToggleMobileSidebar={() => undefined}
        notifications={[]}
        onMarkNotificationRead={() => undefined}
        onMarkAllNotificationsRead={() => undefined}
        liveSaNotifications
      />
      <CreditCustomerWalletPage />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    fullName: 'Live Admin',
  };
});

describe('Credit Customer Wallet live page title', () => {
  it('shows Credit Customer Wallet once with the shared Super Admin header', () => {
    renderLiveCreditPageWithSharedHeader();

    const titles = screen.getAllByRole('heading', {
      name: 'Credit Customer Wallet',
    });
    expect(titles).toHaveLength(1);
    expect(titles[0].className).toContain('text-[22px]');
    expect(titles[0].className).toContain('font-bold');

    expect(screen.getByLabelText(/Customer phone/i)).toBeTruthy();
    expect(
      screen.getByText(
        /Lookup and credit use live Firebase customer wallets only/i
      )
    ).toBeTruthy();
    expect(screen.getByText(/Exact format required/i)).toBeTruthy();

    const page = document.getElementById('credit-customer-wallet-page');
    expect(page?.className).toContain('w-full');
    expect(page?.className).not.toContain('max-w-4xl');
    expect(page?.className).not.toContain('mx-auto');
    expect(mockLookup).not.toHaveBeenCalled();
    expect(mockCredit).not.toHaveBeenCalled();
  });
});
