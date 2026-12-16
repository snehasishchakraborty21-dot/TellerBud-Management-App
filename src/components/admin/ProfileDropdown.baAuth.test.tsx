/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProfileDropdown } from './ProfileDropdown';

const logout = vi.fn(async () => undefined);
const navigate = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_admin' as string,
    roleLabel: 'Business Admin',
    authSource: 'firebase' as const,
    fullName: 'Mwape Banda',
    email: 'ba@example.com',
    businessName: 'Live Agency',
    initials: 'MB',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    logout,
  }),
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

afterEach(() => {
  cleanup();
  logout.mockClear();
  navigate.mockClear();
});

describe('ProfileDropdown Business Admin sign-out', () => {
  it('returns Business Admin sessions to the BA portal login', () => {
    render(
      <MemoryRouter>
        <ProfileDropdown isOpen onClose={() => undefined} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('menuitem', { name: /Sign Out/i }));
    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login?portal=business-admin', {
      replace: true,
    });
  });

  it('exposes Change Passcode for live Firebase BA only', () => {
    render(
      <MemoryRouter>
        <ProfileDropdown isOpen onClose={() => undefined} />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('menuitem', { name: /Change Passcode/i })
    ).toBeTruthy();
  });

  it('keeps Owner sign-out on the Owner portal and omits BA Change Passcode', () => {
    authState.currentUser = {
      role: 'business_owner',
      roleLabel: 'Business Owner',
      authSource: 'firebase',
      fullName: 'Chileshe Mwamba',
      email: 'owner@example.com',
      businessName: 'Live Agency',
      initials: 'CM',
    };
    render(
      <MemoryRouter>
        <ProfileDropdown isOpen onClose={() => undefined} />
      </MemoryRouter>
    );

    expect(
      screen.queryByRole('menuitem', { name: /Change Passcode/i })
    ).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign Out/i }));
    expect(navigate).toHaveBeenCalledWith('/login?portal=business-owner', {
      replace: true,
    });
  });
});
