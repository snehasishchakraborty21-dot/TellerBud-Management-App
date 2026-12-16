/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BA_PASSCODE_CHANGED_SIGN_IN_NOTICE } from '../auth/businessAdminAuth';

const setSelectedLoginRole = vi.fn();

const authState = vi.hoisted(() => ({
  selectedLoginRole: null as null | string,
  isLoading: false,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    selectedLoginRole: authState.selectedLoginRole,
    setSelectedLoginRole: (role: string | null) => {
      authState.selectedLoginRole = role;
      setSelectedLoginRole(role);
    },
    login: vi.fn().mockResolvedValue({ success: true }),
    sendExecutivePhoneCode: vi.fn(),
    verifyExecutivePhoneCode: vi.fn(),
    resetExecutivePhoneSignIn: vi.fn(),
    resendEmailVerification: vi.fn(),
    isLoading: authState.isLoading,
  }),
}));

vi.mock('../config/productionSafety', async () => {
  const actual = await vi.importActual<typeof import('../config/productionSafety')>(
    '../config/productionSafety'
  );
  return {
    ...actual,
    isBusinessOwnerPortalEnabled: () => true,
    getPostAuthLandingPath: (role: string) =>
      role === 'business_admin'
        ? '/business-owner/dashboard'
        : actual.getPostAuthLandingPath(role, false),
  };
});

import { LoginPage } from './LoginPage';

afterEach(() => {
  cleanup();
  setSelectedLoginRole.mockClear();
  authState.selectedLoginRole = null;
  authState.isLoading = false;
});

function renderLogin(
  path = '/login',
  state?: Record<string, unknown>
) {
  return render(
    <MemoryRouter
      initialEntries={
        state
          ? [{ pathname: path.split('?')[0], search: path.includes('?') ? `?${path.split('?')[1]}` : '', state }]
          : [path]
      }
    >
      <LoginPage />
    </MemoryRouter>
  );
}

describe('LoginPage Business Admin portal', () => {
  it('exposes a Business Admin sign-in entry on the portal picker', () => {
    renderLogin();
    expect(
      screen.getByRole('button', {
        name: /Business Admin: Day-to-day business operations/i,
      })
    ).toBeTruthy();
  });

  it('opens BA phone/passcode form from ?portal=business-admin', async () => {
    authState.selectedLoginRole = 'business_admin';
    renderLogin('/login?portal=business-admin');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business Admin Sign-In/i })
      ).toBeTruthy();
    });
    expect(screen.getByLabelText(/Phone Number/i)).toBeTruthy();
    expect(screen.getByLabelText(/^Passcode$/i)).toBeTruthy();
    expect(screen.queryByLabelText(/Business Admin ID/i)).toBeNull();
  });

  it('labels BA sign-in as phone + passcode (not email/password)', async () => {
    authState.selectedLoginRole = 'business_admin';
    renderLogin('/login?portal=business-admin');
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Sign In as Business Admin/i })
      ).toBeTruthy();
    });
    expect(screen.getByPlaceholderText('+260XXXXXXXXX')).toBeTruthy();
    expect(screen.queryByPlaceholderText('TB-BAD-000001')).toBeNull();
    expect(screen.queryByLabelText(/Email Address/i)).toBeNull();
    expect(
      screen.getByText(/Zambia phone number and the passcode created by your Business Owner/i)
    ).toBeTruthy();
  });

  it('shows one-time passcode-updated banner from navigation state', async () => {
    authState.selectedLoginRole = 'business_admin';
    renderLogin('/login?portal=business-admin', {
      baPasscodeNotice: BA_PASSCODE_CHANGED_SIGN_IN_NOTICE,
    });
    await waitFor(() => {
      expect(
        screen.getByRole('status').textContent
      ).toMatch(/Passcode updated\. Sign in with your new passcode\./i);
    });
    expect(document.body.textContent).not.toMatch(/\d{5,12}/);
  });
});
