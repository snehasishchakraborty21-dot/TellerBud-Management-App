/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import {
  BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE,
  BA_PASSCODE_CHANGED_SIGN_IN_NOTICE,
  beginBusinessAdminPasscodeSignOut,
  clearBusinessAdminPasscodeSignOut,
  peekBusinessAdminPasscodeSignOut,
} from '../../auth/businessAdminAuth';

const mockChange = vi.fn();

const baUser = {
  role: 'business_admin' as const,
  authSource: 'firebase' as const,
  uid: 'ba-uid-1',
  businessAdminId: 'TB-BAD-000001',
  businessId: 'TB-BIZ-279101',
};

const authState = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const state = {
    currentUser: null as null | {
      role: string;
      authSource: 'firebase';
      uid: string;
      businessAdminId: string;
      businessId: string;
    },
    selectedLoginRole: null as string | null,
    isCheckingAuth: false,
    isLoading: false,
    listeners,
    emit() {
      listeners.forEach((listener) => listener());
    },
    setSelectedLoginRole(role: string | null) {
      state.selectedLoginRole = role;
      state.emit();
    },
    async logout() {
      state.currentUser = null;
      state.emit();
    },
    login: vi.fn(async () => ({ success: true })),
    sendExecutivePhoneCode: vi.fn(),
    verifyExecutivePhoneCode: vi.fn(),
    resetExecutivePhoneSignIn: vi.fn(),
    resendEmailVerification: vi.fn(),
  };
  return state;
});

vi.mock('../../context/AuthContext', async () => {
  const ReactMod = await import('react');
  return {
    useAuth: () => {
      const [, setTick] = ReactMod.useState(0);
      ReactMod.useEffect(() => {
        const listener = () => setTick((tick) => tick + 1);
        authState.listeners.add(listener);
        return () => {
          authState.listeners.delete(listener);
        };
      }, []);
      return {
        currentUser: authState.currentUser,
        isCheckingAuth: authState.isCheckingAuth,
        selectedLoginRole: authState.selectedLoginRole,
        setSelectedLoginRole: authState.setSelectedLoginRole,
        logout: authState.logout,
        login: authState.login,
        sendExecutivePhoneCode: authState.sendExecutivePhoneCode,
        verifyExecutivePhoneCode: authState.verifyExecutivePhoneCode,
        resetExecutivePhoneSignIn: authState.resetExecutivePhoneSignIn,
        resendEmailVerification: authState.resendEmailVerification,
        isLoading: authState.isLoading,
      };
    },
  };
});

vi.mock('../../services/businessAdminChangePasscodeService', () => ({
  changeBusinessAdminPasscode: (...args: unknown[]) => mockChange(...args),
}));

import { BusinessAdminChangePasscodeModal } from './BusinessAdminChangePasscodeModal';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { LoginPage } from '../../pages/LoginPage';

function LoginRoute() {
  const location = useLocation();
  return (
    <>
      <div data-testid="login-url">
        {location.pathname}
        {location.search}
      </div>
      <LoginPage />
    </>
  );
}

function renderSharedStaffDirectory() {
  return render(
    <MemoryRouter initialEntries={['/business-owner/organization/users']}>
      <Routes>
        <Route
          path="/business-owner/organization/users"
          element={
            <ProtectedRoute allowedRoles={['business_owner', 'business_admin']}>
              <BusinessAdminChangePasscodeModal onClose={() => undefined} />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<LoginRoute />} />
      </Routes>
    </MemoryRouter>
  );
}

function fillValidForm() {
  const passInputs = document.querySelectorAll('input[type="password"]');
  fireEvent.change(passInputs[0], { target: { value: '12345' } });
  fireEvent.change(passInputs[1], { target: { value: '67890' } });
  fireEvent.change(passInputs[2], { target: { value: '67890' } });
}

beforeEach(() => {
  clearBusinessAdminPasscodeSignOut();
  authState.currentUser = { ...baUser };
  authState.selectedLoginRole = null;
  authState.isCheckingAuth = false;
  mockChange.mockReset();
});

afterEach(() => {
  cleanup();
  clearBusinessAdminPasscodeSignOut();
  authState.currentUser = null;
  authState.selectedLoginRole = null;
});

async function expectBusinessAdminNotice(notice: string) {
  await waitFor(() => {
    expect(screen.getByTestId('login-url').textContent).toBe(
      '/login?portal=business-admin'
    );
    expect(
      screen.getByRole('heading', { name: 'Business Admin Sign-In' })
    ).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain(notice);
  });
  expect(
    screen.queryByRole('heading', { name: 'Business Owner Sign-In' })
  ).toBeNull();
  expect(peekBusinessAdminPasscodeSignOut()).toBeNull();
}

describe('Business Admin passcode sign-out on the shared Staff Directory', () => {
  it('keeps a confirmed change on Business Admin sign-in when the signed-out guard runs', async () => {
    authState.currentUser = null;
    beginBusinessAdminPasscodeSignOut(BA_PASSCODE_CHANGED_SIGN_IN_NOTICE);

    renderSharedStaffDirectory();

    await expectBusinessAdminNotice(BA_PASSCODE_CHANGED_SIGN_IN_NOTICE);
    expect(screen.getByRole('status').textContent).not.toContain(
      'could not be confirmed'
    );
  });

  it('keeps an uncertain result on Business Admin sign-in with the uncertain notice', async () => {
    authState.currentUser = null;
    beginBusinessAdminPasscodeSignOut(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE);

    renderSharedStaffDirectory();

    await expectBusinessAdminNotice(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE);
    expect(screen.getByRole('status').textContent).not.toMatch(/Passcode updated/i);
  });

  it('signs out a confirmed dialog submit to the success notice', async () => {
    mockChange.mockResolvedValue({ passcodeChanged: true });
    renderSharedStaffDirectory();
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /Change passcode/i }).closest('form')!
    );

    await expectBusinessAdminNotice(BA_PASSCODE_CHANGED_SIGN_IN_NOTICE);
    expect(mockChange).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).not.toMatch(/12345|67890/);
  });

  it('signs out an uncertain dialog result without the success notice', async () => {
    mockChange.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });
    renderSharedStaffDirectory();
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /Change passcode/i }).closest('form')!
    );

    await expectBusinessAdminNotice(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE);
    expect(screen.getByRole('status').textContent).not.toMatch(/Passcode updated/i);
    expect(document.body.textContent).not.toMatch(/12345|67890/);
  });

  it('still sends an ordinary shared-route sign-out to Owner sign-in', async () => {
    authState.currentUser = null;
    renderSharedStaffDirectory();

    await waitFor(() => {
      expect(screen.getByTestId('login-url').textContent).toBe(
        '/login?portal=business-owner'
      );
      expect(
        screen.getByRole('heading', { name: 'Business Owner Sign-In' })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/Passcode updated/i)).toBeNull();
  });

  it('still sends a BA-only protected route to Business Admin sign-in', async () => {
    authState.currentUser = null;
    render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <Routes>
          <Route
            path="/business-owner/dashboard"
            element={
              <ProtectedRoute allowedRoles={['business_admin']}>
                <div>BA only gate</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<LoginRoute />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('login-url').textContent).toBe(
        '/login?portal=business-admin'
      );
      expect(
        screen.getByRole('heading', { name: 'Business Admin Sign-In' })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('BA only gate')).toBeNull();
  });
});
