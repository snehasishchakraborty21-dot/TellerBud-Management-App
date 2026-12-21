/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const getBusinessProfile = vi.fn(async () => ({
  businessId: 'BIZ-LUS-001',
  businessName: 'Lusaka Central Express Agency',
  ownerName: 'Chileshe Mwamba',
  logoUrl: undefined,
}));

const getBusinessOwnerBusinessProfile = vi.fn(async () => ({
  profile: {
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency North',
    ownerName: 'Live Owner',
    logoUrl: null,
  },
}));

vi.mock('../../services/mockAdminService', () => ({
  adminService: {
    getBusinessProfile: () => getBusinessProfile(),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../../services/businessOwnerBusinessProfileService', () => ({
  getBusinessOwnerBusinessProfile: () => getBusinessOwnerBusinessProfile(),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    uid: 'owner-uid-1',
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Session Agency',
    fullName: 'Session Owner',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../context/BusinessOwnerDateContext', () => ({
  useBusinessOwnerDate: () => ({
    selectedDate: '2026-12-09',
    setSelectedDate: vi.fn(),
  }),
}));

import { AdminHeader } from './AdminHeader';

afterEach(() => {
  cleanup();
  getBusinessProfile.mockClear();
  getBusinessOwnerBusinessProfile.mockClear();
});

describe('AdminHeader live Owner profile', () => {
  it('loads live Owner profile and never calls mock getBusinessProfile', async () => {
    authState.currentUser = {
      uid: 'owner-uid-1',
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Session Agency',
      fullName: 'Session Owner',
    };

    const { container } = render(
      <MemoryRouter initialEntries={['/business-owner/dashboard']}>
        <AdminHeader
          pageTitle="Dashboard"
          onToggleMobileSidebar={() => undefined}
          notifications={[]}
          onMarkNotificationRead={() => undefined}
          onMarkAllNotificationsRead={() => undefined}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getBusinessOwnerBusinessProfile).toHaveBeenCalled();
    });
    expect(getBusinessProfile).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Live Agency North');
    expect(container.textContent).not.toContain('Lusaka Central Express Agency');
    expect(container.textContent).not.toContain('BIZ-LUS-001');
    expect(
      document.getElementById('header-business-identity-trigger')?.getAttribute(
        'aria-label'
      )
    ).toContain('Live Agency North');
    expect(
      document.querySelector('#header-business-identity-trigger .hidden.sm\\:block')
    ).toBeTruthy();
  });

  it('keeps admin search available from the large desktop breakpoint', async () => {
    authState.currentUser = {
      uid: 'sa-uid-1',
      role: 'tellerbud_admin',
      authSource: 'firebase',
      businessId: '',
      businessName: '',
      fullName: 'Live Super Admin',
    };

    render(
      <MemoryRouter initialEntries={['/super-admin/dashboard']}>
        <AdminHeader
          pageTitle="Dashboard"
          onToggleMobileSidebar={() => undefined}
          notifications={[]}
          onMarkNotificationRead={() => undefined}
          onMarkAllNotificationsRead={() => undefined}
        />
      </MemoryRouter>
    );

    const search = document.querySelector('input[aria-label="Search operations"]');
    expect(search).toBeTruthy();
    expect(search?.parentElement?.className).toContain('hidden');
    expect(search?.parentElement?.className).toContain('lg:block');
    expect(search?.parentElement?.className).not.toContain('md:block');
  });
});
