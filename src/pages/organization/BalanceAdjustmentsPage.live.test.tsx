/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockGetAdjustments = vi.fn();
const mockGetById = vi.fn();
const mockCreate = vi.fn();
const mockGetUsers = vi.fn();
const mockGetStores = vi.fn();
const mockGetBooths = vi.fn();
const mockGetBalance = vi.fn();
const mockSubscribe = vi.fn((..._args: unknown[]) => () => undefined);

vi.mock('../../services/organizationService', () => ({
  organizationService: {
    getBalanceAdjustments: (...args: unknown[]) => mockGetAdjustments(...args),
    getBalanceAdjustmentById: (...args: unknown[]) => mockGetById(...args),
    createBalanceAdjustment: (...args: unknown[]) => mockCreate(...args),
    getUsers: (...args: unknown[]) => mockGetUsers(...args),
    getStores: (...args: unknown[]) => mockGetStores(...args),
    getBooths: (...args: unknown[]) => mockGetBooths(...args),
    getAgentCurrentBalance: (...args: unknown[]) => mockGetBalance(...args),
    subscribe: (...args: unknown[]) =>
      (mockSubscribe as (...a: unknown[]) => () => void)(...args),
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Owner',
    businessId: 'BIZ-LUS-001',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { BalanceAdjustmentsPage } from './BalanceAdjustmentsPage';

function renderPage(path = '/business-owner/organization/balance-adjustments') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <BalanceAdjustmentsPage />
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
    fullName: 'Live Owner',
    businessId: 'BIZ-LUS-001',
  };
  mockGetAdjustments.mockReturnValue([
    {
      id: 'ADJ-001',
      adjustmentReference: 'ADJ-2026-0038',
      staffName: 'Kelvin Phiri',
      amount: 1500,
      direction: 'Increase',
      status: 'Completed',
      balanceType: 'Cash Balance',
      reason: 'Mock vault variance',
      previousBalance: 10900,
      newBalance: 12400,
      createdAt: '2026-09-19T14:30:00.000Z',
      createdBy: 'Demo',
      businessId: 'BIZ-LUS-001',
      staffUserId: 'TB-AGT-1024',
      storeId: 'STR-1',
      storeName: 'Cairo Road',
      boothId: 'BTH-1',
      boothName: 'Counter 1',
    },
  ]);
  mockGetUsers.mockReturnValue([]);
  mockGetStores.mockReturnValue([]);
  mockGetBooths.mockReturnValue([]);
  mockGetBalance.mockReturnValue(12400);
  mockCreate.mockReturnValue({
    success: false,
    error: 'blocked',
  });
});

describe('BalanceAdjustmentsPage live Firebase', () => {
  it('shows unavailable without mock KPIs, rows, export, or create', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Balance Adjustments unavailable/i })
      ).toBeTruthy();
    });
    expect(mockGetAdjustments).not.toHaveBeenCalled();
    expect(screen.queryByText(/Kelvin Phiri/i)).toBeNull();
    expect(screen.queryByText(/1500/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export CSV/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /New Balance Adjustment/i })
    ).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', { name: /Balance Adjustments unavailable/i })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('shows unavailable for live Business Admin deep link', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live BA',
      businessId: 'BIZ-LUS-001',
    };
    renderPage('/business-owner/balance-adjustments');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Balance Adjustments unavailable/i })
      ).toBeTruthy();
    });
    expect(screen.queryByText(/Restricted Access/i)).toBeNull();
    expect(mockGetAdjustments).not.toHaveBeenCalled();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen.getAllByText(/not available in a live Business Admin session/i)
        .length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(/not available in a live Business Owner session/i)
    ).toBeNull();
  });

  it('switches from demo to Firebase and hides mock ledger', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
    };
    const { rerender } = render(
      <MemoryRouter
        initialEntries={['/business-owner/organization/balance-adjustments']}
      >
        <BalanceAdjustmentsPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockGetAdjustments).toHaveBeenCalled());
    expect(screen.getByText(/Kelvin Phiri/i)).toBeTruthy();

    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      fullName: 'Live Owner',
      businessId: 'BIZ-LUS-001',
    };
    mockGetAdjustments.mockClear();
    rerender(
      <MemoryRouter
        initialEntries={['/business-owner/organization/balance-adjustments']}
      >
        <BalanceAdjustmentsPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Balance Adjustments unavailable/i })
      ).toBeTruthy();
    });
    expect(mockGetAdjustments).not.toHaveBeenCalled();
  });

  it('preserves demo Owner directory and create affordances', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
    };
    renderPage();
    await waitFor(() => expect(mockGetAdjustments).toHaveBeenCalled());
    expect(
      screen.queryByRole('heading', { name: /Balance Adjustments unavailable/i })
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /New Balance Adjustment/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Export CSV/i })).toBeTruthy();
  });

  it('keeps demo Business Admin restricted (not live unavailable copy)', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      fullName: 'Demo BA',
      businessId: 'BIZ-LUS-001',
    };
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/Restricted Access: Business Owner Only/i)).toBeTruthy();
    });
    expect(
      screen.queryByRole('heading', { name: /Balance Adjustments unavailable/i })
    ).toBeNull();
  });
});
