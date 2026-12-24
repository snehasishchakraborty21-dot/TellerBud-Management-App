/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProductionSafetyGate } from './ProductionSafetyGate';

const authState = vi.hoisted(() => ({
  currentUser: null as null | {
    role: string;
    authSource: 'firebase' | 'local';
    businessId?: string;
    fullName: string;
  },
  isCheckingAuth: false,
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    isCheckingAuth: authState.isCheckingAuth,
  }),
}));

vi.mock('../../config/productionSafety', async () => {
  const actual = await vi.importActual<
    typeof import('../../config/productionSafety')
  >('../../config/productionSafety');
  return {
    ...actual,
    isProductionBuild: () => true,
  };
});

afterEach(() => {
  cleanup();
  authState.currentUser = null;
  authState.isCheckingAuth = false;
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ProductionSafetyGate>
        <Routes>
          <Route
            path="/super-admin/people/business-onboarding"
            element={<div>Onboarding List</div>}
          />
          <Route
            path="/super-admin/people/business-onboarding/:id"
            element={<div>Onboarding Detail</div>}
          />
          <Route
            path="/super-admin/dashboard"
            element={<div>Live Dashboard</div>}
          />
          <Route
            path="/super-admin/wallets/credit-customer-wallet"
            element={<div>Credit Wallet</div>}
          />
          <Route
            path="/super-admin/wallets/customers"
            element={<div>Live Customer Wallets</div>}
          />
          <Route
            path="/super-admin/wallets/customer-withdrawals"
            element={<div>Mock Customer Withdrawals</div>}
          />
          <Route
            path="/business-owner/dashboard"
            element={<div>Owner Dashboard</div>}
          />
          <Route path="/login" element={<div>Login Page</div>} />
          <Route path="/business-signup" element={<div>Signup Form</div>} />
          <Route path="/website/signup" element={<div>Signup Form</div>} />
          <Route
            path="/website/business-signup"
            element={<div>Signup Form</div>}
          />
        </Routes>
      </ProductionSafetyGate>
    </MemoryRouter>
  );
}

describe('ProductionSafetyGate live SA allow-list', () => {
  it('allows Business Onboarding list and detail for authenticated Super Admin', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live SA',
    };
    renderAt('/super-admin/people/business-onboarding');
    expect(screen.getByText('Onboarding List')).toBeTruthy();

    cleanup();
    renderAt('/super-admin/people/business-onboarding/app-1');
    expect(screen.getByText('Onboarding Detail')).toBeTruthy();
  });

  it('allows the live Dashboard sa_reads surface', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live SA',
    };
    renderAt('/super-admin/dashboard');
    expect(screen.getByText('Live Dashboard')).toBeTruthy();
  });

  it('allows live Customer Wallets for authenticated Super Admin', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live SA',
    };
    renderAt('/super-admin/wallets/customers');
    expect(screen.getByText('Live Customer Wallets')).toBeTruthy();
  });

  it('redirects mock-only Customer Withdrawals away from authenticated Super Admin', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
      fullName: 'Live SA',
    };
    renderAt('/super-admin/wallets/customer-withdrawals');
    expect(screen.queryByText('Mock Customer Withdrawals')).toBeNull();
    expect(screen.getByText('Credit Wallet')).toBeTruthy();
  });

  it('redirects the three public signup paths to login', () => {
    for (const path of [
      '/business-signup',
      '/website/signup',
      '/website/business-signup',
    ]) {
      cleanup();
      renderAt(path);
      expect(screen.queryByText('Signup Form')).toBeNull();
      expect(screen.getByText('Login Page')).toBeTruthy();
    }
  });

  it('allows Owner dashboard and does not treat it as mock Admin', () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      fullName: 'Live Owner',
    };
    renderAt('/business-owner/dashboard');
    expect(screen.getByText('Owner Dashboard')).toBeTruthy();
  });
});
