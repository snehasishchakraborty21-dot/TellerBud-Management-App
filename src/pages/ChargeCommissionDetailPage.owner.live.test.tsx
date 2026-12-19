/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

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

import { ChargeCommissionDetailPage } from './ChargeCommissionDetailPage';
import { BusinessChargesRevenueDetailPage } from './BusinessChargesRevenueDetailPage';
import { AgentRevenueDetailPage } from './AgentRevenueDetailPage';

function renderOwnerRoutes(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/transactions/commissions/:recordId"
          element={<ChargeCommissionDetailPage />}
        />
        <Route
          path="/business-owner/transactions/charges-commissions/:recordId"
          element={<ChargeCommissionDetailPage />}
        />
        <Route
          path="/business-owner/charges-revenue/:recordId"
          element={<ChargeCommissionDetailPage />}
        />
        <Route
          path="/charges-commissions/:recordId"
          element={<ChargeCommissionDetailPage />}
        />
        <Route
          path="/business-owner/transactions/commissions/business/:businessId"
          element={<BusinessChargesRevenueDetailPage />}
        />
        <Route
          path="/business-owner/charges-revenue/business/:businessId"
          element={<BusinessChargesRevenueDetailPage />}
        />
        <Route
          path="/business-owner/transactions/commissions/agents/:agentId"
          element={<AgentRevenueDetailPage />}
        />
        <Route
          path="/business-owner/charges-revenue/agents/:agentId"
          element={<AgentRevenueDetailPage />}
        />
        <Route
          path="/charges-revenue/agents/:agentId"
          element={<AgentRevenueDetailPage />}
        />
      </Routes>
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
});

describe('Owner Charges & Revenue deep links live Firebase', () => {
  it('blocks record detail family without substituting mock amounts', async () => {
    renderOwnerRoutes(
      '/business-owner/transactions/commissions/CHG-DEMO-001'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/URL copied from demo cannot show demo amounts/i)
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Completed Cash Pickup/i })
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Print/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
  });

  it('blocks live Business Admin record detail without Owner callable copy mixup', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderOwnerRoutes(
      '/business-owner/transactions/commissions/CHG-DEMO-001'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Live Business Admin sessions cannot open/i)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('blocks legacy record aliases and root charges-commissions deep links', async () => {
    renderOwnerRoutes('/business-owner/charges-revenue/CHG-LEGACY-1');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeTruthy();
    });
    cleanup();

    renderOwnerRoutes('/charges-commissions/CHG-ROOT-1');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeTruthy();
    });
  });

  it('blocks business detail family KPIs and export', async () => {
    renderOwnerRoutes(
      '/business-owner/transactions/commissions/business/BIZ-LUS-001?date=2026-10-05'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business charges & revenue unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Download/i })).toBeNull();
    expect(screen.queryByText(/ZMW /)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', {
          name: /Business charges & revenue unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();

    cleanup();
    renderOwnerRoutes(
      '/business-owner/charges-revenue/business/BIZ-LUS-001?date=2026-10-05'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Business charges & revenue unavailable/i,
        })
      ).toBeTruthy();
    });
  });

  it('blocks agent revenue family KPIs and export', async () => {
    renderOwnerRoutes(
      '/business-owner/transactions/commissions/agents/AGT-LUS-001'
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Agent revenue detail unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Revenue Generated/i)).toBeNull();
    expect(screen.queryByText(/ZMW /)).toBeNull();
    expect(document.querySelector('.max-w-xl')).toBeNull();
    expect(
      screen
        .getByRole('heading', {
          name: /Agent revenue detail unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();

    cleanup();
    renderOwnerRoutes('/charges-revenue/agents/AGT-LUS-001');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Agent revenue detail unavailable/i,
        })
      ).toBeTruthy();
    });
  });

  it('switches from demo Owner to Firebase Owner and hides mock detail', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    const { rerender } = render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/transactions/commissions/CHG-DEMO-001',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/transactions/commissions/:recordId"
            element={<ChargeCommissionDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeNull();
    });

    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    rerender(
      <MemoryRouter
        initialEntries={[
          '/business-owner/transactions/commissions/CHG-DEMO-001',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/transactions/commissions/:recordId"
            element={<ChargeCommissionDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeTruthy();
    });
  });

  it('preserves demo Owner charge detail', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderOwnerRoutes(
      '/business-owner/transactions/commissions/CHG-DEMO-001'
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Charge \/ commission detail unavailable/i,
        })
      ).toBeNull();
    });
  });
});
