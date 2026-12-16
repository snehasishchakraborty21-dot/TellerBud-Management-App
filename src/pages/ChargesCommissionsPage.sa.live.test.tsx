/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { ChargesCommissionsPage } from './ChargesCommissionsPage';

function renderPage(path = '/super-admin/transactions/commissions') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ChargesCommissionsPage />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
  };
});

describe('ChargesCommissionsPage live Firebase Super Admin', () => {
  it('shows unavailable state without mock KPIs, tables, or export controls', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Charges & Revenue unavailable/i })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/not connected to a Firebase Super Admin read contract/i)
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Completed Cash Pickup/i })).toBeTruthy();
    expect(screen.queryByText(/Reservation Charges/i)).toBeNull();
    expect(screen.queryByText(/TellerBud Charges/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Download/i })).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
  });

  it('preserves demo Charges & Revenue for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: /Charges & Revenue unavailable/i,
        })
      ).toBeNull();
    });
    expect(document.getElementById('kpi-reservation-charges')).toBeTruthy();
  });

  it('keeps Firebase Business Owner charges unavailable guard', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
    };
    renderPage('/business-owner/transactions/commissions');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Charges & Revenue unavailable/i })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/not connected to Firebase Management read contracts/i)
    ).toBeTruthy();
  });
});
