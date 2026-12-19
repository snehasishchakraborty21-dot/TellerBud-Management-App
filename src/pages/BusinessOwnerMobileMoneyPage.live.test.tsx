/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockGetMM = vi.fn();
const mockGetKPIs = vi.fn();

vi.mock('../services/adminService', () => ({
  adminService: {
    getMobileMoneyTransactions: (...args: unknown[]) => mockGetMM(...args),
    getMobileMoneyKPIs: (...args: unknown[]) => mockGetKPIs(...args),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../context/BusinessOwnerDateContext', () => ({
  useBusinessOwnerDate: () => ({
    selectedDate: '2026-12-06',
    setSelectedDate: vi.fn(),
    customDateRange: null,
    setCustomDateRange: vi.fn(),
    isCustomRange: false,
  }),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BusinessOwnerMobileMoneyPage } from './BusinessOwnerMobileMoneyPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <BusinessOwnerMobileMoneyPage />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  };
  mockGetMM.mockResolvedValue({ items: [], total: 0, summary: {} });
  mockGetKPIs.mockResolvedValue({
    todayCount: 0,
    weekToDateCount: 0,
    monthToDateCount: 0,
    yearToDateCount: 0,
  });
});

describe('BusinessOwnerMobileMoneyPage live honesty', () => {
  it('labels Pickup/Liquidity Mobile Money unavailable and links to Walk-In', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/Mobile Money Transactions unavailable/i)
      ).toBeTruthy();
    });
    expect(screen.getByText(/Pickup, Liquidity Transfer/i)).toBeTruthy();
    const link = screen.getByRole('link', {
      name: /Agent-Reported Walk-In Activity/i,
    }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(
      '/business-owner/walk-in-transactions'
    );
    expect(mockGetMM).not.toHaveBeenCalled();
    expect(mockGetKPIs).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: /Mobile Money Transactions unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('shows unavailable for live Firebase BA without Walk-In deep-link grant', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByText(/Mobile Money Transactions unavailable/i)
      ).toBeTruthy();
    });
    expect(
      screen.queryByRole('link', {
        name: /Agent-Reported Walk-In Activity/i,
      })
    ).toBeNull();
    expect(mockGetMM).not.toHaveBeenCalled();
    expect(mockGetKPIs).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen.getByText(/no Firebase Business Admin Mobile Money/i)
    ).toBeTruthy();
  });

  it('keeps prototype Mobile Money for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderPage();
    await waitFor(() => {
      expect(mockGetMM).toHaveBeenCalled();
    });
  });
});
