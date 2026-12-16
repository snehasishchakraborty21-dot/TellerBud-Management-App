/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-live-1',
    fullName: 'Live Super Admin',
  },
}));

const mockListOperatingCities = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../services/operatingCitiesAdminService', () => ({
  listOperatingCities: (...args: unknown[]) => mockListOperatingCities(...args),
  createOperatingCity: vi.fn(),
  updateOperatingCity: vi.fn(),
  activateOperatingCity: vi.fn(),
  deactivateOperatingCity: vi.fn(),
}));

import { ProvincesCitiesPage } from './ProvincesCitiesPage';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-live-1',
    fullName: 'Live Super Admin',
  };
  mockListOperatingCities.mockResolvedValue({
    cities: [
      {
        cityId: 'CITY-LSK',
        cityName: 'Lusaka',
        province: 'Lusaka',
        isActive: true,
        displayOrder: 1,
      },
    ],
  });
});

describe('ProvincesCitiesPage live Super Admin preservation (22U)', () => {
  it('keeps Operating Cities live — does not show Configuration Unavailable', async () => {
    render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/provinces-cities']}
      >
        <ProvincesCitiesPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockListOperatingCities).toHaveBeenCalled();
    });

    expect(screen.queryByText(/unavailable/i)).toBeNull();
    expect(
      screen.getByRole('heading', { name: /Provinces & Cities/i })
    ).toBeTruthy();
    expect(screen.getByText('CITY-LSK')).toBeTruthy();
  });
});
