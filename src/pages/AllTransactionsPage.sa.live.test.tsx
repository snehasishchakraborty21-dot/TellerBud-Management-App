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

const mockListRows = vi.fn();
const mockKpis = vi.fn();
const mockListAdminCp = vi.fn();
const mockListAdminPeer = vi.fn();
const mockListAdminCf = vi.fn();
const mockListAdminWalkIn = vi.fn();
const mockListOwnerCp = vi.fn();
const mockListOwnerPeer = vi.fn();
const mockListOwnerCf = vi.fn();
const mockListBusinesses = vi.fn();

vi.mock('../services/adminAllTransactionsBusinessRowsService', () => ({
  listAdminAllTransactionsBusinessRowsPage: (...args: unknown[]) =>
    mockListRows(...args),
}));

vi.mock('../services/adminAllTransactionsBusinessKpisService', () => ({
  getAdminAllTransactionsBusinessKpis: (...args: unknown[]) => mockKpis(...args),
}));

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

vi.mock('../services/adminWalkInService', () => ({
  listAdminWalkInRecordsPage: (...args: unknown[]) =>
    mockListAdminWalkIn(...args),
  getAdminWalkInRecord: vi.fn(),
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
    uid: 'sa-1',
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { AllTransactionsPage } from './AllTransactionsPage';

function listingPage() {
  return {
    source: 'completedCashPickup',
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    dateField: 'completedAtIso',
    amountField: 'reservationAmountNgwee',
    amountNote: 'note',
    transactionType: null,
    requestType: null,
    status: null,
    pageSize: 10,
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDocumentLimitPerBusiness: 500,
    scanDocumentLimitPerRequest: 2000,
    scanDeadlineMs: 45000,
    agentsOnline: { state: 'unavailable', reason: 'unavailable' },
    mixedTransactionCount: { state: 'unavailable', reason: 'unavailable' },
    mixedTransactionValue: { state: 'unavailable', reason: 'unavailable' },
    pendingOrProcessing: { state: 'unavailable', reason: 'unavailable' },
    failedOrCancelled: { state: 'unavailable', reason: 'unavailable' },
    lastActivity: { state: 'unavailable', reason: 'unavailable' },
    businesses: [
      {
        businessId: 'TB-BIZ-000001',
        name: 'Cairo Agency',
        status: 'Active',
        ownerPublicId: null,
        ownerName: 'Amina Banda',
        ownerEmail: null,
        registeredAgentCount: { state: 'complete', count: 2 },
        agentsOnline: { state: 'unavailable', reason: 'unavailable' },
        sourceCountKind: 'completed',
        sourceCount: { state: 'complete', count: 1 },
        sourceAmount: {
          state: 'complete',
          amountNgwee: 500000,
          amount: '5000.00',
          currency: 'ZMW',
        },
        excludedUnmappableCount: 0,
        mixedTransactionCount: { state: 'unavailable', reason: 'unavailable' },
        mixedTransactionValue: { state: 'unavailable', reason: 'unavailable' },
        pendingOrProcessing: { state: 'unavailable', reason: 'unavailable' },
        failedOrCancelled: { state: 'unavailable', reason: 'unavailable' },
        lastActivity: { state: 'unavailable', reason: 'unavailable' },
      },
    ],
    nextPageToken: null,
  };
}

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
    uid: 'sa-1',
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
  mockListRows.mockResolvedValue(listingPage());
  mockKpis.mockResolvedValue({
    source: 'completedCashPickup',
    fromDate: '2026-08-01',
    toDate: '2026-08-14',
    timeZone: 'Africa/Lusaka',
    transactionType: null,
    requestType: null,
    status: null,
    dateField: 'completedAtIso',
    countKind: 'completed',
    amountField: 'reservationAmountNgwee',
    amountLabel: 'OTC principal: stored reservationAmountNgwee',
    amountNote: 'note',
    directoryOrder: 'activatedAtIsoDescBusinessIdDesc',
    scanDirectoryDocumentLimit: 500,
    scanMatchingDocumentLimit: 2000,
    scanDocumentLimitPerBusiness: 500,
    scanRequestDocumentLimit: 2500,
    scanDeadlineMs: 45000,
    eligibleBusinessCount: null,
    sourceCount: { state: 'unavailable', reason: 'unavailable' },
    sourceAmount: { state: 'unavailable', reason: 'unavailable' },
    excludedUnmappableCount: null,
    totalTransactions: { state: 'unavailable', reason: 'unavailable' },
    pendingOrProcessing: { state: 'unavailable', reason: 'unavailable' },
    failedOrCancelled: { state: 'unavailable', reason: 'unavailable' },
  });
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
  mockListAdminWalkIn.mockResolvedValue({
    records: [],
    nextPageToken: null,
  });
});

describe('AllTransactionsPage live Firebase Super Admin', () => {
  it('shows the all-Business overview without source tabs or a Business selector', async () => {
    renderPage();
    expect(screen.getByLabelText('All Transactions source')).toBeTruthy();
    expect(
      screen.queryByRole('tab', { name: 'Completed Cash Pickup' })
    ).toBeNull();
    expect(
      screen.queryByLabelText(/Completed Cash Pickup Business selector/i)
    ).toBeNull();
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-completed').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-pending').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-failed').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).toBe('—');
    expect(screen.getByRole('button', { name: 'Export' })).toHaveProperty(
      'disabled',
      true
    );
    expect(mockListRows).not.toHaveBeenCalled();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListOwnerCp).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/from date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-08-01' },
    });
    fireEvent.change(screen.getByLabelText(/to date \(Africa\/Lusaka\)/i), {
      target: { value: '2026-08-14' },
    });
    await waitFor(() => {
      expect(screen.getByText('Cairo Agency')).toBeTruthy();
    });
    expect(mockListRows).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'completedCashPickup',
        fromDate: '2026-08-01',
        toDate: '2026-08-14',
      })
    );
    expect(screen.getByTestId('live-sa-kpi-total').textContent).toBe('—');
    expect(screen.getByTestId('live-sa-kpi-value').textContent).not.toMatch(
      /5,?000/
    );
  });

  it('opens a locked Business-scoped Cash Pickup view with the selected dates', async () => {
    renderPage(
      '/super-admin/transactions/all?source=cash_pickup&businessId=TB-BIZ-000001&fromDate=2026-08-01&toDate=2026-08-14'
    );
    await waitFor(() => {
      expect(mockListAdminCp).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
        })
      );
    });
    expect(screen.getByText('Back to All Transactions')).toBeTruthy();
    expect(
      screen.queryByLabelText(/Completed Cash Pickup Business selector/i)
    ).toBeNull();
    expect(mockListRows).not.toHaveBeenCalled();
    expect(screen.getByText('TB-BIZ-000001')).toBeTruthy();
  });

  it('opens a locked Walk-In view with the same type and dates', async () => {
    renderPage(
      '/super-admin/transactions/all?source=walk_in&businessId=TB-BIZ-000001&fromDate=2026-08-01&toDate=2026-08-14&transactionType=deposit'
    );
    await waitFor(() => {
      expect(mockListAdminWalkIn).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
          transactionType: 'deposit',
        })
      );
    });
    expect(screen.queryByLabelText(/Walk-In Business selector/i)).toBeNull();
  });

  it('opens locked Agent Liquidity and Owner Cash/Float views with the same dates and type', async () => {
    const { unmount } = renderPage(
      '/super-admin/transactions/all?source=peer_liquidity&businessId=TB-BIZ-000001&fromDate=2026-08-01&toDate=2026-08-14&requestType=float'
    );
    await waitFor(() => {
      expect(mockListAdminPeer).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
          requestType: 'float',
        })
      );
    });
    expect(
      screen.queryByLabelText(/Completed Agent Liquidity Business selector/i)
    ).toBeNull();
    expect(screen.queryByText(/Business profile/i)).toBeNull();
    unmount();

    renderPage(
      '/super-admin/transactions/all?source=owner_cash_float&businessId=TB-BIZ-000001&fromDate=2026-08-01&toDate=2026-08-14&requestType=cash'
    );
    await waitFor(() => {
      expect(mockListAdminCf).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: 'TB-BIZ-000001',
          fromDate: '2026-08-01',
          toDate: '2026-08-14',
          requestType: 'cash',
        })
      );
    });
    expect(
      screen.queryByLabelText(/Completed Owner Cash\/Float Business selector/i)
    ).toBeNull();
  });

  it('keeps a Business query without valid dates on the overview instead of a profile', async () => {
    renderPage(
      '/super-admin/transactions/all?source=cash_pickup&businessId=TB-BIZ-000001'
    );
    expect(screen.getByLabelText('All Transactions source')).toBeTruthy();
    expect(screen.queryByText('Back to All Transactions')).toBeNull();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListRows).not.toHaveBeenCalled();
  });

  it('preserves demo All Transactions for local Super Admin', async () => {
    authState.currentUser = {
      uid: 'sa-demo',
      role: 'super_admin',
      authSource: 'local',
    };
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Total Transactions')).toBeTruthy();
    });
    expect(screen.queryByLabelText('All Transactions source')).toBeNull();
    expect(mockListRows).not.toHaveBeenCalled();
    expect(mockListAdminCp).not.toHaveBeenCalled();
    expect(mockListBusinesses).not.toHaveBeenCalled();
    expect(screen.queryByTestId('live-sa-completed-kpi-cards')).toBeNull();
  });
});
