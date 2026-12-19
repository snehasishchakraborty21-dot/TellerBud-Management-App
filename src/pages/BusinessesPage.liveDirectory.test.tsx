/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListPage = vi.hoisted(() => vi.fn());
const mockGetBusinesses = vi.hoisted(() => vi.fn());

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      role: 'super_admin',
      authSource: 'firebase',
      uid: 'sa-live-directory',
      fullName: 'Live Super Admin',
    },
  }),
}));

vi.mock('../services/adminBusinessesService', () => ({
  listAdminBusinessesPage: (...args: unknown[]) => mockListPage(...args),
  updateAdminBusinessStatusWithReconcile: vi.fn(),
}));

vi.mock('../services/businessService', () => ({
  businessService: {
    getBusinesses: (...args: unknown[]) => mockGetBusinesses(...args),
    subscribe: () => () => undefined,
  },
}));

import { BusinessesPage } from './BusinessesPage';

const liveRow = {
  businessId: 'TB-BIZ-260701',
  name: 'Live Directory Agency',
  status: 'Active',
  ownerPublicId: 'TB-BOO-260701',
  ownerName: 'Directory Owner',
  ownerEmail: null,
  onboardingApplicationId: null,
  logoInitials: 'LD',
  activatedAt: '2026-12-10T12:00:00.000Z',
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedAt: '2026-12-10T12:00:00.000Z',
};

describe('BusinessesPage live Super Admin directory', () => {
  afterEach(() => {
    cleanup();
    mockListPage.mockReset();
    mockGetBusinesses.mockReset();
  });

  it('loads the callable page and does not read the local business seed', async () => {
    mockListPage.mockResolvedValue({
      businesses: [liveRow],
      nextPageToken: null,
    });

    const view = render(
      <MemoryRouter>
        <BusinessesPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Live Directory Agency')).toBeTruthy();
    expect(screen.queryByText('Lusaka Central Express Agency')).toBeNull();
    expect(mockGetBusinesses).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(mockListPage).toHaveBeenCalledWith({
        pageSize: 10,
        pageToken: null,
        status: null,
      });
    });
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    expect(screen.getByRole('heading', { name: 'Businesses' })).toBeTruthy();
    expect(
      screen.getByText(/agent \/ wallet metrics unavailable from list API/)
    ).toBeTruthy();
  });
});
