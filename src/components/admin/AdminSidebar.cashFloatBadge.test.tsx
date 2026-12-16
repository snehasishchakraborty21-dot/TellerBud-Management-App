/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/mockAdminService', () => ({
  adminService: {
    getCashFloatStatusSummary: vi.fn(async () => ({
      all: 18,
      pendingReview: 5,
      approved: 3,
      processing: 2,
      fulfilled: 5,
      fulfilmentReported: 0,
      completed: 0,
      rejected: 2,
      cancelled: 1,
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
    role: 'business_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessName: 'Live Agency',
    businessId: 'TB-BIZ-009901',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AdminSidebar } from './AdminSidebar';

afterEach(() => {
  cleanup();
});

describe('AdminSidebar Cash/Float badge initial render', () => {
  it('starts at 0 for live Firebase BA without flashing mock pending count', () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessName: 'Live Agency',
      businessId: 'TB-BIZ-009901',
    };
    const { container } = render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <AdminSidebar isMobileOpen={false} onCloseMobile={() => undefined} />
      </MemoryRouter>
    );
    // Live BA Cash / Float is wired — label must not flash mock pending badge (5)
    // and must not be marked Unavailable.
    expect(container.textContent).not.toMatch(/(^|[^\d])5([^\d]|$)/);
    const cfLabel = Array.from(container.querySelectorAll('a, span, button')).find(
      (el) => el.textContent?.includes('Cash / Float Requests')
    );
    expect(cfLabel?.textContent).toMatch(/Cash \/ Float Requests/);
    expect(cfLabel?.textContent).not.toContain('(Unavailable)');
    expect(cfLabel?.textContent).not.toMatch(/\b5\b/);
  });

  it('starts at 0 for live Firebase Owner', () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessName: 'Live Agency',
      businessId: 'TB-BIZ-009901',
    };
    const { container } = render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <AdminSidebar isMobileOpen={false} onCloseMobile={() => undefined} />
      </MemoryRouter>
    );
    const cfLabel = Array.from(container.querySelectorAll('a, span, button')).find(
      (el) => el.textContent?.includes('Cash / Float')
    );
    expect(cfLabel?.textContent || '').not.toMatch(/\b5\b/);
  });
});
