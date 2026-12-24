/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../services/mockAdminService', () => ({
  adminService: {
    getBusinessProfile: vi.fn(async () => ({
      businessId: 'BIZ-LUS-001',
      businessName: 'Lusaka Central Express Agency',
      ownerName: 'Chileshe Mwamba',
    })),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      uid: 'USR-BO-001',
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Lusaka Central Express Agency',
      fullName: 'Chileshe Mwamba',
    },
  }),
}));

vi.mock('../../context/BusinessOwnerDateContext', () => ({
  useBusinessOwnerDate: () => ({
    selectedDate: '2026-12-25',
    setSelectedDate: vi.fn(),
    customDateRange: null,
    isCustomRange: false,
    resetToToday: vi.fn(),
  }),
}));

import { AdminHeader } from './AdminHeader';

afterEach(() => {
  cleanup();
});

function renderHeader(pathname: string, pageTitle: string) {
  return render(
    <MemoryRouter initialEntries={[pathname]}>
      <AdminHeader
        pageTitle={pageTitle}
        onToggleMobileSidebar={() => undefined}
        notifications={[]}
        onMarkNotificationRead={() => undefined}
        onMarkAllNotificationsRead={() => undefined}
      />
    </MemoryRouter>
  );
}

describe('STEP 13C.2B Mobile Money header', () => {
  it('keeps the complete accessible name and responsive visible headings', () => {
    renderHeader(
      '/business-owner/mobile-money-transactions',
      'Mobile Money Transactions'
    );

    const heading = screen.getByRole('heading', {
      name: 'Mobile Money Transactions',
    });
    expect(heading.className).toContain('whitespace-nowrap');
    expect(heading.className).not.toContain('truncate');
    expect(heading.textContent).toContain('Mobile Money');
    expect(heading.textContent).toContain('Mobile Money Transactions');
    expect(heading.querySelector('.md\\:hidden')?.textContent).toBe('Mobile Money');
    expect(heading.querySelector('.hidden.md\\:inline')?.textContent).toBe(
      'Mobile Money Transactions'
    );
  });

  it('hides the decorative date indicator until extra-large widths on this page', () => {
    const { container } = renderHeader(
      '/business-owner/mobile-money-transactions',
      'Mobile Money Transactions'
    );
    expect(container.querySelector('.hidden.xl\\:inline-flex')).toBeTruthy();
    expect(container.querySelector('.hidden.md\\:inline-flex')).toBeNull();
  });

  it('does not change unrelated portal headings', () => {
    renderHeader('/business-owner/dashboard', 'Dashboard');
    const heading = screen.getByRole('heading', { name: 'Dashboard' });
    expect(heading.className).toContain('truncate');
    expect(heading.textContent).toBe('Dashboard');
  });
});
