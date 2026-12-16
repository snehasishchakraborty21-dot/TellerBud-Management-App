/** @vitest-environment jsdom */
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE,
  BA_PASSCODE_CHANGED_SIGN_IN_NOTICE,
  clearBusinessAdminPasscodeSignOut,
  peekBusinessAdminPasscodeSignOut,
} from '../../auth/businessAdminAuth';

const mockChange = vi.fn();
const logout = vi.fn(async () => undefined);
const navigate = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin' as string,
    authSource: 'firebase' as const,
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000101',
    businessId: 'biz-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout,
  }),
}));

vi.mock('../../services/businessAdminChangePasscodeService', () => ({
  changeBusinessAdminPasscode: (...args: unknown[]) => mockChange(...args),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>(
    'react-router-dom'
  );
  return {
    ...actual,
    useNavigate: () => navigate,
  };
});

import { BusinessAdminChangePasscodeModal } from './BusinessAdminChangePasscodeModal';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  clearBusinessAdminPasscodeSignOut();
  authState.currentUser = {
    role: 'business_admin',
    authSource: 'firebase',
    uid: 'ba-uid-1',
    businessAdminId: 'TB-BAD-000101',
    businessId: 'biz-1',
  };
});

beforeEach(() => {
  clearBusinessAdminPasscodeSignOut();
  logout.mockResolvedValue(undefined);
});

function fillValidForm() {
  const passInputs = document.querySelectorAll('input[type="password"]');
  fireEvent.change(passInputs[0], { target: { value: '12345' } });
  fireEvent.change(passInputs[1], { target: { value: '67890' } });
  fireEvent.change(passInputs[2], { target: { value: '67890' } });
}

describe('BusinessAdminChangePasscodeModal', () => {
  it('masks fields, blocks duplicate taps, signs out on confirmed success', async () => {
    let resolveChange: (v: unknown) => void = () => undefined;
    mockChange.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveChange = resolve;
        })
    );

    render(<BusinessAdminChangePasscodeModal onClose={vi.fn()} />);

    const passInputs = document.querySelectorAll('input[type="password"]');
    expect(passInputs.length).toBe(3);
    fillValidForm();

    const form = screen
      .getByRole('button', { name: /Change passcode/i })
      .closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockChange).toHaveBeenCalledTimes(1);
    });
    expect(mockChange).toHaveBeenCalledWith({
      currentPasscode: '12345',
      newPasscode: '67890',
    });

    logout.mockImplementation(async () => {
      expect(peekBusinessAdminPasscodeSignOut()).toBe(
        BA_PASSCODE_CHANGED_SIGN_IN_NOTICE
      );
    });
    resolveChange({ passcodeChanged: true });
    await waitFor(() => {
      expect(logout).toHaveBeenCalled();
    });
    expect(navigate).toHaveBeenCalledWith('/login?portal=business-admin', {
      replace: true,
      state: { baPasscodeNotice: BA_PASSCODE_CHANGED_SIGN_IN_NOTICE },
    });
    expect(document.body.textContent).not.toMatch(/12345|67890/);
  });

  it('shows wrong-current without claiming success', async () => {
    mockChange.mockRejectedValue({
      kind: 'wrong_current',
      message: 'Current passcode is incorrect. Try again.',
    });

    render(<BusinessAdminChangePasscodeModal onClose={vi.fn()} />);
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /Change passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/incorrect/i);
    });
    expect(logout).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows lockout without revealing account internals', async () => {
    mockChange.mockRejectedValue({
      kind: 'lockout',
      message: 'Too many passcode change attempts. Wait a moment and try again.',
    });

    render(<BusinessAdminChangePasscodeModal onClose={vi.fn()} />);
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /Change passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/Too many/i);
    });
    expect(screen.getByRole('alert').textContent).not.toMatch(/hash|uid|token/i);
  });

  it('on ambiguous network outcome signs out locally without claiming success', async () => {
    logout.mockImplementation(async () => {
      expect(peekBusinessAdminPasscodeSignOut()).toBe(
        BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE
      );
    });
    mockChange.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });

    render(<BusinessAdminChangePasscodeModal onClose={vi.fn()} />);
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /Change passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(logout).toHaveBeenCalled();
    });
    expect(navigate).toHaveBeenCalledWith('/login?portal=business-admin', {
      replace: true,
      state: { baPasscodeNotice: BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE },
    });
    expect(document.body.textContent).not.toMatch(/12345|67890/);
  });

  it('recovers inactive session by signing out to BA login', async () => {
    mockChange.mockRejectedValue({
      kind: 'inactive_session',
      message: 'Your Business Admin session is no longer active. Sign in again.',
    });

    render(<BusinessAdminChangePasscodeModal onClose={vi.fn()} />);
    fillValidForm();
    fireEvent.submit(
      screen.getByRole('button', { name: /Change passcode/i }).closest('form')!
    );

    await waitFor(() => {
      expect(logout).toHaveBeenCalled();
    });
    expect(navigate).toHaveBeenCalledWith(
      '/login?portal=business-admin',
      expect.objectContaining({ replace: true })
    );
  });

  it('hides for non-BA roles (Owner isolation)', () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      uid: 'owner-1',
      businessAdminId: '',
      businessId: 'biz-1',
    };
    const { container } = render(
      <BusinessAdminChangePasscodeModal onClose={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });
});
