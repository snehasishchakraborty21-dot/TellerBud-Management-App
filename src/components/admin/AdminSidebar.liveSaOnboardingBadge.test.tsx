/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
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

describe('AdminSidebar live Super Admin onboarding badge', () => {
  it('does not seed Business Onboarding badge from mock attentionCount', () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'firebase',
    };

    const { container } = render(
      <MemoryRouter initialEntries={['/super-admin/dashboard']}>
        <AdminSidebar isMobileOpen={false} onCloseMobile={() => undefined} />
      </MemoryRouter>
    );

    const onboardingLabel = Array.from(
      container.querySelectorAll('a, span, button')
    ).find((el) => el.textContent?.includes('Business Onboarding'));

    expect(onboardingLabel?.textContent || '').toMatch(/Business Onboarding/);
    expect(onboardingLabel?.textContent || '').not.toMatch(/\b3\b/);
    expect(container.textContent || '').not.toMatch(
      /Business Onboarding[\s\S]{0,40}\b3\b/
    );
  });
});
