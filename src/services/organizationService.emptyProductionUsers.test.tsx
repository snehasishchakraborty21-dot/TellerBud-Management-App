/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

vi.hoisted(() => {
  localStorage.clear();
  sessionStorage.clear();
});

vi.mock('firebase/functions', () => ({
  httpsCallable: () => async () => ({ data: {} }),
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, callback: (user: null) => void) => {
    queueMicrotask(() => callback(null));
    return () => undefined;
  },
  signInWithCustomToken: vi.fn(),
  signOut: vi.fn(async () => undefined),
  signInWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  RecaptchaVerifier: vi.fn(),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  isAuthEmulatorEnabled: () => false,
  isFunctionsEmulatorEnabled: () => false,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({ currentUser: null }),
}));

vi.mock('../data/mockOrganizationData', async () => {
  const actual = await vi.importActual<
    typeof import('../data/mockOrganizationData')
  >('../data/mockOrganizationData');
  return { ...actual, INITIAL_USERS: [] };
});

import App from '../App';
import type { AuthenticatedUser } from '../types/auth';
import { organizationService } from './organizationService';

const localOwner: AuthenticatedUser = {
  uid: 'local-owner',
  fullName: 'Local Owner',
  email: 'owner@example.com',
  role: 'business_owner',
  roleLabel: 'Business Owner',
  businessId: 'BIZ-LUS-001',
  businessName: 'Fixture Business',
  initials: 'LO',
  accountStatus: 'Active',
  authSource: 'local',
};

afterEach(() => {
  cleanup();
});

describe('empty production mock staff directory', () => {
  it('does not throw while starting up or navigating signed out', async () => {
    expect(organizationService.getAllUsers()).toEqual([]);
    expect(organizationService.getUsers(localOwner)).toEqual([]);

    window.history.replaceState({}, '', '/login');
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Select Your Portal/i })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Something went wrong/i)).toBeNull();

    window.history.pushState({}, '', '/business-owner/dashboard');
    window.dispatchEvent(new PopStateEvent('popstate'));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business Owner Sign-In/i })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('heading', { name: /Something went wrong/i })).toBeNull();
    expect(screen.queryByText(/USR-BO-001/)).toBeNull();
    expect(screen.queryByText(/USR-BA-002/)).toBeNull();
  });
});
