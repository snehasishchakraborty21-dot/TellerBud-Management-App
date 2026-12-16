/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { OWNER_CP_TXN_FEE_FIELDS_NOTE } from '../types/businessOwnerCashPickupTransactions';

const mockGetTxn = vi.fn();
const mockGetPeer = vi.fn();
const mockGetOwnerCf = vi.fn();
const mockBaGetTxn = vi.fn();
const mockBaGetPeer = vi.fn();
const mockBaGetOwnerCf = vi.fn();
const mockGetBusinessTxn = vi.fn();

vi.mock('../services/businessOwnerCashPickupTransactionsService', () => ({
  listBusinessOwnerCashPickupTransactionsPage: vi.fn(),
  getBusinessOwnerCashPickupTransaction: (...args: unknown[]) =>
    mockGetTxn(...args),
}));

vi.mock('../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: vi.fn(),
  getBusinessOwnerCompletedPeerCashFloat: (...args: unknown[]) =>
    mockGetPeer(...args),
}));

vi.mock('../services/businessOwnerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedCashFloatTransactionsPage: vi.fn(),
  getBusinessOwnerCompletedCashFloatTransaction: (...args: unknown[]) =>
    mockGetOwnerCf(...args),
}));

vi.mock('../services/businessAdminCashPickupTransactionsService', () => ({
  listBusinessAdminCashPickupTransactionsPage: vi.fn(),
  getBusinessAdminCashPickupTransaction: (...args: unknown[]) =>
    mockBaGetTxn(...args),
}));

vi.mock('../services/businessAdminPeerCashFloatTransactionsService', () => ({
  listBusinessAdminCompletedPeerCashFloatPage: vi.fn(),
  getBusinessAdminCompletedPeerCashFloat: (...args: unknown[]) =>
    mockBaGetPeer(...args),
}));

vi.mock('../services/businessAdminCashFloatTransactionsService', () => ({
  listBusinessAdminCompletedCashFloatTransactionsPage: vi.fn(),
  getBusinessAdminCompletedCashFloatTransaction: (...args: unknown[]) =>
    mockBaGetOwnerCf(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getBusinessTransactionByReference: (...args: unknown[]) =>
      mockGetBusinessTxn(...args),
  },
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

import { TransactionDetailPage } from './TransactionDetailPage';

const TXN = {
  transactionId: 'cash_pickup:req-done-1',
  requestId: 'req-done-1',
  source: 'cash_pickup' as const,
  serviceType: 'cashPickup' as const,
  status: 'completed' as const,
  transactionType: 'withdrawal' as const,
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  amountNgwee: 500000,
  amount: '5000.00',
  currency: 'ZMW' as const,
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
  feeFieldsNote: OWNER_CP_TXN_FEE_FIELDS_NOTE,
};

function renderDetail(path = '/business-owner/transactions/all/req-done-1') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/transactions/all/:reference"
          element={<TransactionDetailPage />}
        />
        <Route
          path="/business-owner/transactions/:reference"
          element={<TransactionDetailPage />}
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
  mockGetTxn.mockResolvedValue({ transaction: TXN });
  mockGetPeer.mockResolvedValue({ transaction: null });
  mockGetOwnerCf.mockResolvedValue({ transaction: null });
  mockBaGetTxn.mockResolvedValue({ transaction: TXN });
  mockBaGetPeer.mockResolvedValue({ transaction: null });
  mockBaGetOwnerCf.mockResolvedValue({ transaction: null });
  mockGetBusinessTxn.mockResolvedValue(null);
});

describe('TransactionDetailPage live Firebase Owner', () => {
  it('loads completed Cash Pickup detail with stored fee wording', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('req-done-1')).toBeTruthy();
    });
    expect(mockGetTxn).toHaveBeenCalledWith('req-done-1');
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.getByText(/Reservation fee \(saved\)/i)).toBeTruthy();
    expect(screen.getByText(/Agent-visible share \(saved\)/i)).toBeTruthy();
    expect(screen.getByText('ZMW 50.00')).toBeTruthy();
    expect(screen.getByText('ZMW 35.00')).toBeTruthy();
    expect(
      screen.getAllByText(/not paid earnings or commission settlement/i).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/paid commission/i)).toBeNull();
    expect(screen.queryByText(/\+260/)).toBeNull();
  });

  it('shows unavailable for stale/foreign/not-found detail with back/refresh', async () => {
    mockGetTxn.mockRejectedValue({
      kind: 'not_found',
      message: 'Cash Pickup transaction was not found.',
    });
    renderDetail('/business-owner/transactions/all/req-missing');
    await waitFor(() => {
      expect(
        screen.getByText(/Cash Pickup transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Cash Pickup transaction was not found/i)
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Back to Completed Cash Pickup/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
  });

  it('routes peer TB-ATL detail and shows stale peer as unavailable without mock fallback', async () => {
    mockGetPeer.mockRejectedValue({
      kind: 'not_found',
      message: 'Peer Cash/Float transaction was not found.',
    });
    renderDetail(
      '/business-owner/transactions/all/TB-ATL-009999?source=peer_liquidity'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Agent Liquidity transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockGetPeer).toHaveBeenCalledWith('TB-ATL-009999');
    expect(mockGetTxn).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: /Back to Completed Agent Liquidity/i })
    ).toBeTruthy();
  });

  it('routes Owner Cash/Float TB-CFR stale detail as unavailable without mock fallback', async () => {
    mockGetOwnerCf.mockRejectedValue({
      kind: 'not_found',
      message: 'Owner Cash/Float transaction was not found.',
    });
    renderDetail(
      '/business-owner/transactions/all/TB-CFR-009999?source=owner_cash_float'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Owner Cash\/Float transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockGetOwnerCf).toHaveBeenCalledWith('TB-CFR-009999');
    expect(mockGetTxn).not.toHaveBeenCalled();
    expect(mockGetPeer).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', {
        name: /Back to Completed Owner Cash\/Float/i,
      })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });
});

describe('TransactionDetailPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('loads completed Cash Pickup via BA get — never Owner/mock', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('req-done-1')).toBeTruthy();
    });
    expect(mockBaGetTxn).toHaveBeenCalledWith('req-done-1');
    expect(mockGetTxn).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.getByText(/Reservation fee \(saved\)/i)).toBeTruthy();
    expect(
      screen.getAllByText(/not paid earnings or commission settlement/i).length
    ).toBeGreaterThan(0);
  });

  it('shows unavailable for stale/foreign BA detail without list-row substitute', async () => {
    mockBaGetTxn.mockRejectedValue({
      kind: 'not_found',
      message: 'Cash Pickup transaction was not found for this Business Admin.',
    });
    renderDetail('/business-owner/transactions/all/req-missing');
    await waitFor(() => {
      expect(
        screen.getByText(/Cash Pickup transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockBaGetTxn).toHaveBeenCalled();
    expect(mockGetTxn).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Customer')).toBeNull();
  });

  it('routes peer and Owner Cash/Float BA gets; stale stays unavailable', async () => {
    mockBaGetPeer.mockRejectedValue({
      kind: 'not_found',
      message: 'Peer Cash/Float transaction was not found.',
    });
    renderDetail(
      '/business-owner/transactions/all/TB-ATL-009999?source=peer_liquidity'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Agent Liquidity transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockBaGetPeer).toHaveBeenCalledWith('TB-ATL-009999');
    expect(mockGetPeer).not.toHaveBeenCalled();

    cleanup();
    mockBaGetOwnerCf.mockRejectedValue({
      kind: 'not_found',
      message: 'Owner Cash/Float transaction was not found.',
    });
    renderDetail(
      '/business-owner/transactions/all/TB-CFR-009999?source=owner_cash_float'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Owner Cash\/Float transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockBaGetOwnerCf).toHaveBeenCalledWith('TB-CFR-009999');
    expect(mockGetOwnerCf).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
  });

  it('clears demo detail when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetBusinessTxn.mockResolvedValue({
      id: 'TX-1',
      reference: 'TX-DEMO-1',
      category: 'Cash Pickup',
      transactionType: 'Withdrawal',
      amount: 100,
      status: 'Completed',
      customerOrCounterparty: 'Demo Customer',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      dateTime: '2026-01-01 10:00',
      rawDate: '2026-01-01',
    });
    renderDetail('/business-owner/transactions/all/TX-DEMO-1');
    await waitFor(() => {
      expect(mockGetBusinessTxn).toHaveBeenCalled();
    });

    mockGetBusinessTxn.mockClear();
    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    mockBaGetTxn.mockRejectedValue({
      kind: 'not_found',
      message: 'Cash Pickup transaction was not found for this Business Admin.',
    });
    renderDetail('/business-owner/transactions/all/TX-DEMO-1');
    await waitFor(() => {
      expect(
        screen.getByText(/Cash Pickup transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockBaGetTxn).toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Customer')).toBeNull();
  });
});

describe('TransactionDetailPage demo isolation', () => {
  it('keeps prototype detail for local Owners', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    mockGetBusinessTxn.mockResolvedValue({
      id: 'TX-1',
      reference: 'TX-DEMO-1',
      category: 'Cash Pickup',
      transactionType: 'Withdrawal',
      amount: 100,
      status: 'Completed',
      customerOrCounterparty: 'Demo Customer',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
      dateTime: '2026-01-01 10:00',
      rawDate: '2026-01-01',
    });
    renderDetail('/business-owner/transactions/all/TX-DEMO-1');
    await waitFor(() => {
      expect(mockGetBusinessTxn).toHaveBeenCalled();
    });
    expect(mockGetTxn).not.toHaveBeenCalled();
  });
});
