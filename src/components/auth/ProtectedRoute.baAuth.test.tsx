/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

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

afterEach(() => {
  cleanup();
  authState.currentUser = null;
  authState.isCheckingAuth = false;
});

function renderGuarded(
  allowedRoles: Array<
    'super_admin' | 'executive' | 'business_owner' | 'business_admin'
  >,
  initialPath = '/business-owner/dashboard'
) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route
          path="/business-owner/dashboard"
          element={
            <ProtectedRoute allowedRoles={allowedRoles}>
              <div>BA Dashboard Gate</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/super-admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['super_admin']}>
              <div>Super Admin Only</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Login Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute Business Admin isolation', () => {
  it('allows a confirmed Firebase BA with businessId onto Owner/BA routes', () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      fullName: 'Live BA',
    };
    renderGuarded(['business_owner', 'business_admin']);
    expect(screen.getByText('BA Dashboard Gate')).toBeTruthy();
  });

  it('sends BA without businessId back to BA sign-in', () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Incomplete BA',
    };
    renderGuarded(['business_owner', 'business_admin']);
    expect(screen.getByText('Login Page')).toBeTruthy();
    expect(screen.queryByText('BA Dashboard Gate')).toBeNull();
  });

  it('does not grant Super Admin routes to a Business Admin session', () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      fullName: 'Live BA',
    };
    render(
      <MemoryRouter initialEntries={['/super-admin/dashboard']}>
        <Routes>
          <Route
            path="/super-admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <div>Super Admin Only</div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/business-owner/dashboard"
            element={<div>BA Landing</div>}
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.queryByText('Super Admin Only')).toBeNull();
    expect(screen.getByText('BA Landing')).toBeTruthy();
  });

  it('preserves unauthenticated redirect to BA portal login for BA-only gates', () => {
    authState.currentUser = null;
    render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <Routes>
          <Route
            path="/business-owner/dashboard"
            element={
              <ProtectedRoute allowedRoles={['business_admin']}>
                <div>BA Only</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByText('Login Page')).toBeTruthy();
  });
});
