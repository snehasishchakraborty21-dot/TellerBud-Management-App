/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MOCK_BO_NOTIFICATIONS } from '../data/mockNotificationsData';
import { computeDynamicReservationFee } from '../data/mockChargesCommissionsData';
import { isPathAllowedInProduction } from '../config/productionSafety';
import { MobileMoneySummaryCards } from '../components/mobile-money/MobileMoneySummaryCards';
import { MonthlyRevenueOverviewChart } from '../components/dashboard/MonthlyRevenueOverviewChart';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as string,
    authSource: 'local' as 'firebase' | 'local',
    businessId: 'BIZ-LUS-001',
    businessName: 'Lusaka Central Express Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../context/BusinessOwnerDateContext', () => ({
  useBusinessOwnerDate: () => ({
    selectedDate: '2026-09-08',
    setSelectedDate: vi.fn(),
    customDateRange: null,
    setCustomDateRange: vi.fn(),
    isCustomRange: false,
  }),
}));

import { BusinessOwnerMobileMoneyDetailPage } from './BusinessOwnerMobileMoneyDetailPage';
import { BusinessOwnerMobileMoneyPage } from './BusinessOwnerMobileMoneyPage';
import { ChargeCommissionDetailPage } from './ChargeCommissionDetailPage';
import { BusinessOwnerDashboardPage } from './BusinessOwnerDashboardPage';

function renderMmDetail(reference = 'TB-TXN-9081') {
  return render(
    <MemoryRouter
      initialEntries={[`/business-owner/mobile-money-transactions/${reference}`]}
    >
      <Routes>
        <Route
          path="/business-owner/mobile-money-transactions/:reference"
          element={<BusinessOwnerMobileMoneyDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function renderCommissionDetail(recordId: string) {
  return render(
    <MemoryRouter
      initialEntries={[`/business-owner/transactions/commissions/${recordId}`]}
    >
      <Routes>
        <Route
          path="/business-owner/transactions/commissions/:recordId"
          element={<ChargeCommissionDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'local',
    businessId: 'BIZ-LUS-001',
    businessName: 'Lusaka Central Express Agency',
  };
});

describe('STEP 13C.2 deferred MNO Commission presentation', () => {
  it('shows Commission Soon on demo Mobile Money detail and keeps reservation charges', async () => {
    renderMmDetail();
    await waitFor(() => {
      expect(screen.getByLabelText('Commission, Soon')).toBeTruthy();
    });
    expect(screen.getByText('Soon')).toBeTruthy();
    expect(screen.queryByText(/MNO Commission Status/i)).toBeNull();
    expect(screen.queryByText(/belongs to Phase 2/i)).toBeNull();
    expect(screen.queryByText(/Coming Soon — Phase 2/i)).toBeNull();
    expect(screen.getByText(/Agency Service Earnings \(80%\)/i)).toBeTruthy();
    expect(screen.getByText(/TellerBud Platform Share \(20%\)/i)).toBeTruthy();
  });

  it('shows Commission Soon on demo Mobile Money listing without simulated amounts', async () => {
    render(
      <MemoryRouter>
        <BusinessOwnerMobileMoneyPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByLabelText('Commission, Soon')).toBeTruthy();
    });
    expect(screen.getAllByText('Soon').length).toBeGreaterThan(0);
    expect(screen.queryByText('Month to Date Commission')).toBeNull();
    expect(screen.queryByText(/MNO commission will be available in Phase 2/i)).toBeNull();
  });

  it('replaces simulated commission detail amounts with Soon', async () => {
    renderCommissionDetail('TB-CMS-9022');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Commission' })).toBeTruthy();
    });
    expect(screen.getByLabelText('Commission, Soon')).toBeTruthy();
    expect(screen.getByText('Soon')).toBeTruthy();
    expect(screen.queryByText(/Commission Amount/i)).toBeNull();
    expect(screen.queryByText(/Commission Rate/i)).toBeNull();
    expect(screen.queryByText(/1\.00%/)).toBeNull();
    expect(screen.queryByText(/Settlement Status/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export PDF/i })).toBeNull();
  });

  it('keeps demo reservation charge detail available', async () => {
    renderCommissionDetail('CHG-001');
    await waitFor(() => {
      expect(document.getElementById('charge-detail-page')).toBeTruthy();
    });
    expect(screen.queryByLabelText('Commission, Soon')).toBeNull();
  });

  it('keeps live Firebase commission detail blocked', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderCommissionDetail('TB-CMS-9022');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByText('Soon')).toBeNull();
    expect(screen.queryByText(/Commission Amount/i)).toBeNull();
  });

  it('suppresses commission-credit demo notifications and keeps charge examples', () => {
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) =>
        /Commission Credited|Commission Settlement/i.test(item.title)
      )
    ).toBe(false);
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) => item.id === 'NOTIF-CHG-002')
    ).toBe(false);
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) => item.id === 'NOTIF-CHG-003')
    ).toBe(false);
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) =>
        /Commission earnings of ZMW 180\.00|performance tier commission of ZMW 1,200\.00/.test(
          item.message
        )
      )
    ).toBe(false);
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) => item.id === 'NOTIF-CHG-001')
    ).toBe(true);
    expect(
      MOCK_BO_NOTIFICATIONS.some((item) => item.id === 'NOTIF-CHG-004')
    ).toBe(true);
  });

  it('shows dashboard Commission Soon without invented earnings', async () => {
    render(
      <MemoryRouter>
        <BusinessOwnerDashboardPage />
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getAllByText('Commission').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Soon').length).toBeGreaterThan(0);
    expect(screen.queryByText('Commissions Earned')).toBeNull();
    expect(screen.queryByText('Coming Soon')).toBeNull();
  });

  it('standardizes remaining MNO Commission Coming Soon labels to Soon', () => {
    render(
      <MobileMoneySummaryCards
        kpis={{
          todayCount: 1,
          weekToDateCount: 1,
          monthToDateCount: 1,
          yearToDateCount: 1,
        }}
      />
    );
    expect(screen.getByLabelText('Commission, Soon')).toBeTruthy();
    expect(screen.getByText('Soon')).toBeTruthy();
    cleanup();

    render(<MonthlyRevenueOverviewChart year={2026} />);
    expect(screen.getAllByText('Soon').length).toBeGreaterThan(0);
    expect(screen.queryByText('Coming Soon')).toBeNull();
  });

  it('does not change reservation fee calculation', () => {
    const fee = computeDynamicReservationFee(3500, 30);
    expect(fee.reservationFee).toBe(65);
    expect(fee.tellerBudCharge).toBe(13);
    expect(fee.businessRevenue).toBe(52);
  });

  it('does not open a new production Commission route', () => {
    expect(
      isPathAllowedInProduction('/super-admin/transactions/commissions', true)
    ).toBe(true);
    expect(isPathAllowedInProduction('/transactions/commissions', true)).toBe(
      false
    );
    expect(isPathAllowedInProduction('/commissions', true)).toBe(false);
  });

  it('places the Commission heading and Soon badge together on the left', async () => {
    renderCommissionDetail('TB-CMS-9022');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Commission' })).toBeTruthy();
    });
    const group = screen.getByLabelText('Commission, Soon');
    expect(group.className).toContain('justify-start');
    expect(group.className).toContain('gap-2.5');
    expect(group.className).not.toContain('justify-between');
    expect(group.querySelector('h1')?.textContent).toBe('Commission');
    expect(group.textContent).toContain('Soon');
  });
});
