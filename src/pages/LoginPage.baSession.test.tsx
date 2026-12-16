/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockCallable = vi.fn();
const sessionState = vi.hoisted(() => ({
  payload: null as Record<string, unknown> | null,
}));

vi.mock('firebase/functions', () => ({
  httpsCallable: (_functions: unknown, name: string) => {
    return (payload: unknown) => mockCallable(name, payload);
  },
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (
    _auth: unknown,
    callback: (user: null) => void
  ) => {
    callback(null);
    return () => undefined;
  },
  signInWithCustomToken: vi.fn(async () => ({
    user: { uid: 'firebase-ba-uid' },
  })),
  signOut: vi.fn(async () => undefined),
  signInWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  RecaptchaVerifier: vi.fn(),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({ currentUser: null }),
}));

vi.mock('../config/productionSafety', async () => {
  const actual = await vi.importActual<typeof import('../config/productionSafety')>(
    '../config/productionSafety'
  );
  return {
    ...actual,
    isBusinessOwnerPortalEnabled: () => true,
  };
});

import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from './LoginPage';

const canonicalSession = {
  staffId: 'TB-BAD-279101',
  publicBusinessAdminId: 'TB-BAD-279101',
  authUid: 'step27i9-business-admin',
  displayName: 'TEST BusinessAdmin',
  email: 'ba@example.com',
  role: 'business_admin',
  accountStatus: 'Active',
  businessId: 'TB-BIZ-279101',
  businessName: 'TEST Step27I9 Device Business',
  businessStatus: 'Active',
};

beforeEach(() => {
  sessionState.payload = { ...canonicalSession };
  mockCallable.mockReset();
  mockCallable.mockImplementation(async (name: string) => {
    if (name === 'signInBusinessAdmin') {
      return { data: { customToken: 'tok_exchange' } };
    }
    if (name === 'getBusinessAdminSession') {
      return { data: sessionState.payload };
    }
    if (name === 'getBusinessOwnerSession') {
      throw { code: 'functions/permission-denied' };
    }
    return { data: {} };
  });
});

afterEach(() => {
  cleanup();
});

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login?portal=business-admin']}>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

async function submitBusinessAdminSignIn() {
  await waitFor(() => {
    expect(
      screen.getByRole('heading', { name: /Business Admin Sign-In/i })
    ).toBeTruthy();
  });
  fireEvent.change(screen.getByLabelText(/Phone Number/i), {
    target: { value: '0971000001' },
  });
  fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
    target: { value: '654321' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: /Sign In as Business Admin/i })
  );
}

describe('LoginPage Business Admin session parsing', () => {
  it('accepts a valid displayName-only session during Business Admin sign-in', async () => {
    renderLogin();
    await submitBusinessAdminSignIn();

    await waitFor(() => {
      expect(mockCallable).toHaveBeenCalledWith('signInBusinessAdmin', {
        phone: '+260971000001',
        passcode: '654321',
      });
    });
    const signInPayload = mockCallable.mock.calls.find(
      (call) => call[0] === 'signInBusinessAdmin'
    )?.[1] as Record<string, unknown>;
    expect(signInPayload).not.toHaveProperty('publicBusinessAdminId');
    expect(signInPayload).not.toHaveProperty('staffId');
    expect(signInPayload).not.toHaveProperty('businessId');
    await waitFor(() => {
      expect(mockCallable).toHaveBeenCalledWith(
        'getBusinessAdminSession',
        {}
      );
    });
    await waitFor(() => {
      expect(
        screen.queryByText(
          /Business Admin session response was incomplete/i
        )
      ).toBeNull();
    });
    expect(
      screen.queryByText(/Invalid Business Admin phone or passcode/i)
    ).toBeNull();
  });

  it('keeps Business Admin sign-in disabled until phone and passcode are valid', async () => {
    renderLogin();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Business Admin Sign-In/i })
      ).toBeTruthy();
    });
    const submitDisabled = () =>
      (
        screen.getByRole('button', {
          name: /Sign In as Business Admin/i,
        }) as HTMLButtonElement
      ).disabled;
    expect(submitDisabled()).toBe(true);

    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: 'TB-BAD-279101' },
    });
    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '654321' },
    });
    expect(submitDisabled()).toBe(true);

    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: '0971000001' },
    });
    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '1234' },
    });
    expect(submitDisabled()).toBe(true);

    fireEvent.change(screen.getByLabelText(/^Passcode$/i), {
      target: { value: '654321' },
    });
    expect(submitDisabled()).toBe(false);

    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: '+260 971 000 001' },
    });
    expect(submitDisabled()).toBe(false);
    expect(mockCallable).not.toHaveBeenCalledWith(
      'signInBusinessAdmin',
      expect.anything()
    );
  });

  it('shows the incomplete-session error for a malformed displayName response', async () => {
    sessionState.payload = {
      ...canonicalSession,
      displayName: '',
    };
    renderLogin();
    await submitBusinessAdminSignIn();

    await waitFor(() => {
      expect(
        screen.getByText(
          /Business Admin session response was incomplete. Please try again shortly./i
        )
      ).toBeTruthy();
    });
  });
});
