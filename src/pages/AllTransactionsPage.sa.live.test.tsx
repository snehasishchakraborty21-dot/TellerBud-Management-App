/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockListAdminCp = vi.fn();
const mockListAdminPeer = vi.fn();
const mockListAdminCf = vi.fn();
const mockListOwnerCp = vi.fn();
const mockListOwnerPeer = vi.fn();
const mockListOwnerCf = vi.fn();
const mockListBusinesses = vi.fn();

vi.mock('../services/adminCashPickupTransactionsService', () => ({
  listAdminCompletedCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListAdminCp(...args),
  getAdminCompletedCashPickupTransaction: vi.fn(),
}));

vi.mock('../services/adminPeerCashFloatTransactionsService', () => ({
  listAdminCompletedPeerCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListAdminPeer(...args),
  getAdminCompletedPeerCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/adminCashFloatTransactionsService', () => ({
  listAdminCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListAdminCf(...args),
  getAdminCompletedCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/businessOwnerCashPickupTransactionsService', () => ({
  listBusinessOwnerCashPickupTransactionsPage: (...args: unknown[]) =>
    mockListOwnerCp(...args),
  getBusinessOwnerCashPickupTransaction: vi.fn(),
}));

vi.mock('../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: (...args: unknown[]) =>
    mockListOwnerPeer(...args),
  getBusinessOwnerCompletedPeerCashFloat: vi.fn(),
}));

vi.mock('../services/businessOwnerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedCashFloatTransactionsPage: (...args: unknown[]) =>
    mockListOwnerCf(...args),
  getBusinessOwnerCompletedCashFloatTransaction: vi.fn(),
}));

vi.mock('../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AllTransactionsPage } from './AllTransactionsPage';

function renderPage(path = '/super-admin/transactions/all') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AllTransactionsPage />
    </MemoryRouter>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
  };
  mockListBusinesses.mockResolvedValue([
    {
      businessId: 'TB-BIZ-000001',
      name: 'Cairo Agency',
      status: 'Active',
      ownerPublicId: null,
      ownerName: null,
      ownerEmail: null,
      onboardingApplicationId: null,
      logoInitials: 'CA',
      activatedAt: null,
      createdAt: null,
      updatedAt: null,
    },
  ]);
  mockListAdminCp.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
  mockListAdminPeer.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
  mockListAdminCf.mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  });
});

describe('AllTransactionsPage live Firebase Super Admin', () => {
  it('hosts three separate completed tabs — no Owner API or mock totals', async () => {
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Cash Pickup' })
      ).toBeTruthy();
    });
    expect(
      screen.getByRole('tab', { name: 'Completed Cash Pickup' })
    ).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Completed Agent Liquidity' })
    ).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Completed Owner Cash/Float' })
    ).toBeTruthy();
    expect(mockListOwnerCp).not.toHaveBeenCalled();
    expect(mockListOwnerPeer).not.toHaveBeenCalled();
    expect(mockListOwnerCf).not.toHaveBeenCalled();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    expect(mockListAdminCf).not.toHaveBeenCalled();
    expect(screen.getByTestId('live-sa-completed-kpi-cards')).toBeTruthy();
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-pending').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-failed').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
    expect(screen.getByText('Total Transactions')).toBeTruthy();
    expect(screen.getAllByText('Completed').length).toBeGreaterThan(0);
    expect(screen.getByText('Pending or Processing')).toBeTruthy();
    expect(screen.getByText('Failed or Cancelled')).toBeTruthy();
    expect(screen.getByText('Total Transaction Value')).toBeTruthy();
    expect(
      screen.queryByText(/Sources stay separate — no cross-source grand total/i)
    ).toBeNull();
    expect(
      screen.queryByText(/Demo businesses are never used/i)
    ).toBeNull();
    expect(
      screen.queryByText(/frozen from the assignment snapshot/i)
    ).toBeNull();
    expect(screen.queryByText(/reservationFee/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Total revenue/i)).toBeNull();
    expect(screen.queryByText(/ZMW 0/i)).toBeNull();
    expect(screen.queryByText(/^0$/)).toBeNull();

    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListAdminCp).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000001' })
      );
    });
    expect(mockListOwnerCp).not.toHaveBeenCalled();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    expect(mockListAdminCf).not.toHaveBeenCalled();
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
    expect(screen.queryByText(/No completed Cash Pickup transactions/i)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Agent Liquidity' })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Agent Liquidity' })
      ).toBeTruthy();
    });
    expect(screen.getByTestId('live-sa-completed-kpi-cards')).toBeTruthy();
    expect(screen.getByTestId('live-sa-kpi-pending').textContent).toBe('—');
    expect(
      screen.queryByText(/Sources stay separate — no cross-source grand total/i)
    ).toBeNull();
    expect(screen.queryByText(/receipt attestation/i)).toBeNull();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    fireEvent.change(
      screen.getByLabelText(/Completed Agent Liquidity Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListAdminPeer).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000001' })
      );
    });
    expect(mockListOwnerPeer).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole('tab', { name: 'Completed Owner Cash/Float' })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Owner Cash/Float' })
      ).toBeTruthy();
    });
    expect(mockListAdminCf).not.toHaveBeenCalled();
    fireEvent.change(
      screen.getByLabelText(/Completed Owner Cash\/Float Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(mockListAdminCf).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: 'TB-BIZ-000001' })
      );
    });
    expect(mockListOwnerCf).not.toHaveBeenCalled();
    expect(screen.getByTestId('live-sa-kpi-failed').textContent).toBe('—');
    expect(screen.queryByText(/Owner fulfilment/i)).toBeNull();
    expect(screen.queryByText(/settlement actions/i)).toBeNull();
  });

  it('keeps KPI cards unavailable after a loaded completed page', async () => {
    mockListAdminCp.mockResolvedValue({
      transactions: [
        {
          transactionId: 'cash_pickup:req-done-1',
          requestId: 'req-done-1',
          source: 'cash_pickup',
          serviceType: 'cashPickup',
          status: 'completed',
          transactionType: 'withdrawal',
          vendorType: 'mno',
          vendorName: 'MTN',
          vendorCode: 'mtn',
          amountNgwee: 500000,
          amount: '5000.00',
          currency: 'ZMW',
          completedAt: '2026-08-14T10:00:00.000Z',
          assigned: {
            publicAgentId: 'TB-AGT-000001',
            agentDisplayName: 'Synth BoothAgent',
            businessId: 'TB-BIZ-000001',
            businessName: 'Live Agency',
            storeId: 'TB-STR-000001',
            storeName: 'Cairo Road',
            boothId: 'TB-BTH-000001',
            boothName: 'Counter 1',
            servicePointLabel: null,
            assignedAt: '2026-08-14T09:00:00.000Z',
          },
          reservationFee: '50.00',
          agentVisibleShare: '35.00',
        },
      ],
      nextPageToken: 'page-2',
    });
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByLabelText(/Completed Cash Pickup Business selector/i)
      ).toBeTruthy();
    });
    fireEvent.change(
      screen.getByLabelText(/Completed Cash Pickup Business selector/i),
      { target: { value: 'TB-BIZ-000001' } }
    );
    await waitFor(() => {
      expect(screen.getByText('req-done-1')).toBeTruthy();
    });
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-total').textContent).not.toBe('1');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).not.toMatch(
      /5,?000/
    );
  });

  it('shows a compact empty directory state without supportive copy', async () => {
    mockListBusinesses.mockResolvedValue([]);
    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'No Businesses available' })
      ).toBeTruthy();
    });
    expect(
      screen.queryByText(/The Business Directory returned no Businesses/i)
    ).toBeNull();
    expect(
      screen.queryByText(/Choose a Business after one appears/i)
    ).toBeNull();
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(mockListAdminCp).not.toHaveBeenCalled();
  });

  it('preserves demo All Transactions for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderPage();
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Completed Cash Pickup' })
      ).toBeNull();
    });
    expect(
      screen.queryByRole('tab', { name: 'Completed Agent Liquidity' })
    ).toBeNull();
    expect(
      screen.queryByRole('tab', { name: 'Completed Owner Cash/Float' })
    ).toBeNull();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListAdminPeer).not.toHaveBeenCalled();
    expect(mockListAdminCf).not.toHaveBeenCalled();
    expect(mockListBusinesses).not.toHaveBeenCalled();
    expect(screen.queryByTestId('live-sa-completed-kpi-cards')).toBeNull();
    expect(screen.getByText('Total Transactions')).toBeTruthy();
  });
});
