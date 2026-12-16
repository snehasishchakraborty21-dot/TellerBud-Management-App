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
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ADMIN_CP_TXN_FEE_FIELDS_NOTE } from '../types/adminCashPickupTransactions';

const mockGetAdmin = vi.fn();
const mockGetAdminPeer = vi.fn();
const mockGetAdminCf = vi.fn();
const mockGetOwner = vi.fn();
const mockGetOwnerPeer = vi.fn();
const mockGetOwnerCf = vi.fn();
const mockGetBusinessTxn = vi.fn();

vi.mock('../services/adminCashPickupTransactionsService', () => ({
  getAdminCompletedCashPickupTransaction: (...args: unknown[]) =>
    mockGetAdmin(...args),
  listAdminCompletedCashPickupTransactionsPage: vi.fn(),
}));

vi.mock('../services/adminPeerCashFloatTransactionsService', () => ({
  getAdminCompletedPeerCashFloatTransaction: (...args: unknown[]) =>
    mockGetAdminPeer(...args),
  listAdminCompletedPeerCashFloatTransactionsPage: vi.fn(),
}));

vi.mock('../services/adminCashFloatTransactionsService', () => ({
  getAdminCompletedCashFloatTransaction: (...args: unknown[]) =>
    mockGetAdminCf(...args),
  listAdminCompletedCashFloatTransactionsPage: vi.fn(),
}));

vi.mock('../services/businessOwnerCashPickupTransactionsService', () => ({
  getBusinessOwnerCashPickupTransaction: (...args: unknown[]) =>
    mockGetOwner(...args),
  listBusinessOwnerCashPickupTransactionsPage: vi.fn(),
}));

vi.mock('../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: vi.fn(),
  getBusinessOwnerCompletedPeerCashFloat: (...args: unknown[]) =>
    mockGetOwnerPeer(...args),
}));

vi.mock('../services/businessOwnerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedCashFloatTransactionsPage: vi.fn(),
  getBusinessOwnerCompletedCashFloatTransaction: (...args: unknown[]) =>
    mockGetOwnerCf(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getBusinessTransactionByReference: (...args: unknown[]) =>
      mockGetBusinessTxn(...args),
  },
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

import { TransactionDetailPage } from './TransactionDetailPage';
import { OWNER_PEER_CF_RECEIPT_NOTE } from '../types/businessOwnerPeerCashFloatTransactions';
import { OWNER_CF_TXN_RECEIPT_NOTE } from '../types/businessOwnerCashFloatTransactions';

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
  feeFieldsNote: ADMIN_CP_TXN_FEE_FIELDS_NOTE,
};

const PEER_TXN = {
  transactionId: 'peer_cash_float:TB-ATL-000001',
  requestId: 'TB-ATL-000001',
  source: 'peer_cash_float' as const,
  status: 'completed' as const,
  requestType: 'float' as const,
  amountNgwee: 150000,
  amount: '1500.00',
  currency: 'ZMW' as const,
  completedAt: '2026-08-14T10:00:00.000Z',
  vendorType: 'mno' as const,
  vendorName: 'MTN',
  vendorCode: 'mtn',
  requester: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Requester Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: 'TB-BTH-000001',
    boothName: 'Counter 1',
    businessId: 'TB-BIZ-000001',
  },
  matchedAgent: {
    publicAgentId: 'TB-AGT-000099',
    displayName: 'Matched Agent',
    storeId: null,
    storeName: 'Other Store',
    boothId: null,
    boothName: 'Booth A',
    businessId: 'TB-BIZ-000099',
  },
  receipt: {
    receivedFullAmount: true as const,
    amount: '1500.00',
    amountNgwee: 150000,
    currency: 'ZMW' as const,
    recordedAt: '2026-08-14T09:55:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno' as const,
    vendorName: 'MTN',
    vendorCode: 'mtn',
  },
  receiptNote: OWNER_PEER_CF_RECEIPT_NOTE,
};

const CF_TXN = {
  transactionId: 'owner_cash_float:TB-CFR-000001',
  requestId: 'TB-CFR-000001',
  source: 'owner_cash_float' as const,
  status: 'completed' as const,
  requestType: 'float' as const,
  amountNgwee: 200000,
  amount: '2000.00',
  currency: 'ZMW' as const,
  completedAt: '2026-08-14T12:00:00.000Z',
  vendorType: 'mno' as const,
  vendorName: 'Airtel',
  vendorCode: 'airtel',
  agent: {
    publicAgentId: 'TB-AGT-000001',
    displayName: 'Booth Agent',
    storeId: 'TB-STR-000001',
    storeName: 'Cairo Road',
    boothId: null,
    boothName: null,
    servicePointName: null,
  },
  ownerFulfilment: {
    deliveredFullAmount: true as const,
    amount: '2000.00',
    amountNgwee: 200000,
    currency: 'ZMW' as const,
    requestType: 'float' as const,
    method: 'manual_float_transfer' as const,
    manualReference: 'REF-OWN-1',
    reportedAt: '2026-08-14T11:00:00.000Z',
    reportedByOwnerId: 'owner-1',
    vendorType: 'mno' as const,
    vendorName: 'Airtel',
    vendorCode: 'airtel',
  },
  agentReceipt: {
    receivedFullAmount: true as const,
    amount: '2000.00',
    amountNgwee: 200000,
    currency: 'ZMW' as const,
    requestType: 'float' as const,
    confirmedAt: '2026-08-14T11:30:00.000Z',
    confirmedByPublicAgentId: 'TB-AGT-000001',
    vendorType: 'mno' as const,
    vendorName: 'Airtel',
    vendorCode: 'airtel',
  },
  receiptNote: OWNER_CF_TXN_RECEIPT_NOTE,
};

function renderSa(
  path = '/super-admin/transactions/all/req-done-1?businessId=TB-BIZ-000001&source=cash_pickup'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/transactions/all/:reference"
          element={<TransactionDetailPage />}
        />
        <Route
          path="/super-admin/transactions/all"
          element={<div>SA Completed Cash Pickup list</div>}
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
    role: 'super_admin',
    authSource: 'firebase',
  };
  mockGetAdmin.mockResolvedValue({ transaction: TXN });
  mockGetAdminPeer.mockResolvedValue({ transaction: PEER_TXN });
  mockGetAdminCf.mockResolvedValue({ transaction: CF_TXN });
  mockGetOwner.mockResolvedValue({ transaction: TXN });
  mockGetOwnerPeer.mockResolvedValue({ transaction: PEER_TXN });
  mockGetOwnerCf.mockResolvedValue({ transaction: CF_TXN });
  mockGetBusinessTxn.mockResolvedValue(null);
});

describe('TransactionDetailPage live Firebase Super Admin', () => {
  it('loads Admin completed Cash Pickup detail with businessId — never Owner API', async () => {
    renderSa();
    await waitFor(() => {
      expect(mockGetAdmin).toHaveBeenCalledWith({
        businessId: 'TB-BIZ-000001',
        requestId: 'req-done-1',
      });
    });
    expect(mockGetOwner).not.toHaveBeenCalled();
    expect(mockGetAdminPeer).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.getByText('req-done-1')).toBeTruthy();
    expect(screen.getByText(/Reservation fee \(saved\)/i)).toBeTruthy();
    expect(screen.getByText(/Agent-visible share \(saved\)/i)).toBeTruthy();
    expect(
      screen.getAllByText(/not paid earnings or commission settlement/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByText(/not independent provider settlement/i)
    ).toBeTruthy();
    expect(screen.queryByText(/paid commission/i)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /Back to Completed Cash Pickup/i })
    );
    await waitFor(() => {
      expect(screen.getByText('SA Completed Cash Pickup list')).toBeTruthy();
    });
  });

  it('shows Unavailable when saved fees, share, and nullable names are absent', async () => {
    mockGetAdmin.mockResolvedValue({
      transaction: {
        ...TXN,
        vendorName: '',
        vendorCode: '',
        reservationFee: null,
        agentVisibleShare: null,
        assigned: {
          ...TXN.assigned,
          agentDisplayName: null,
          businessName: null,
          storeName: null,
          boothName: null,
          servicePointLabel: null,
        },
      },
    });
    renderSa();
    await waitFor(() => {
      expect(screen.getByText(/Reservation fee \(saved\)/i)).toBeTruthy();
    });
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(1);
    expect(screen.getByText(/Agent-visible share \(saved\)/i)).toBeTruthy();
    expect(screen.queryByText('ZMW 50.00')).toBeNull();
  });

  it('loads Admin completed Agent Liquidity detail — never Owner peer callable', async () => {
    renderSa(
      '/super-admin/transactions/all/TB-ATL-000001?businessId=TB-BIZ-000001&source=peer_liquidity'
    );
    await waitFor(() => {
      expect(mockGetAdminPeer).toHaveBeenCalledWith({
        businessId: 'TB-BIZ-000001',
        requestId: 'TB-ATL-000001',
      });
    });
    expect(mockGetOwnerPeer).not.toHaveBeenCalled();
    expect(mockGetAdmin).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    expect(screen.getByText('Vendor')).toBeTruthy();
    expect(screen.getByText(/Full-amount receipt \(saved\)/i)).toBeTruthy();
    expect(
      screen.getAllByText(/not a wallet transfer or provider settlement/i)
        .length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('TB-STR-MATCHED-FAKE')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /Back to Completed Agent Liquidity/i })
    );
    await waitFor(() => {
      expect(screen.getByText('SA Completed Cash Pickup list')).toBeTruthy();
    });
  });

  it('loads Admin completed Owner Cash/Float detail — never Owner CF callable', async () => {
    renderSa(
      '/super-admin/transactions/all/TB-CFR-000001?businessId=TB-BIZ-000001&source=owner_cash_float'
    );
    await waitFor(() => {
      expect(mockGetAdminCf).toHaveBeenCalledWith({
        businessId: 'TB-BIZ-000001',
        requestId: 'TB-CFR-000001',
      });
    });
    expect(mockGetOwnerCf).not.toHaveBeenCalled();
    expect(mockGetAdmin).not.toHaveBeenCalled();
    expect(mockGetAdminPeer).not.toHaveBeenCalled();
    expect(mockGetBusinessTxn).not.toHaveBeenCalled();
    expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Owner fulfilment' })
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Agent full-amount receipt' })
    ).toBeTruthy();
    expect(screen.getByText('Vendor')).toBeTruthy();
    expect(
      screen.getAllByText(/not proof of a wallet debit/i).length
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByText(/Reverse/i)).toBeNull();
    expect(screen.queryByText(/Payout/i)).toBeNull();

    fireEvent.click(
      screen.getByRole('button', {
        name: /Back to Completed Owner Cash\/Float/i,
      })
    );
    await waitFor(() => {
      expect(screen.getByText('SA Completed Cash Pickup list')).toBeTruthy();
    });
  });

  it('shows unavailable for missing businessId without substituting another record', async () => {
    renderSa('/super-admin/transactions/all/req-done-1?source=cash_pickup');
    await waitFor(() => {
      expect(
        screen.getByText(/Cash Pickup transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockGetAdmin).not.toHaveBeenCalled();
    expect(mockGetOwner).not.toHaveBeenCalled();
    expect(screen.queryByText('req-done-1')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Back to Completed Cash Pickup/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });

  it('shows unavailable Agent Liquidity for missing businessId / not-found', async () => {
    renderSa(
      '/super-admin/transactions/all/TB-ATL-000001?source=peer_liquidity'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Agent Liquidity transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockGetAdminPeer).not.toHaveBeenCalled();
    expect(mockGetOwnerPeer).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-ATL-000001')).toBeNull();

    cleanup();
    mockGetAdminPeer.mockRejectedValue({
      kind: 'not_found',
      message: 'Peer Cash/Float transaction was not found.',
    });
    renderSa(
      '/super-admin/transactions/all/TB-ATL-009999?businessId=TB-BIZ-000001&source=peer_liquidity'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Agent Liquidity transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Peer Cash\/Float transaction was not found/i)
    ).toBeTruthy();
    expect(screen.queryByText('TB-ATL-000001')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Back to Completed Agent Liquidity/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });

  it('shows unavailable Owner Cash/Float for missing businessId / not-found', async () => {
    renderSa(
      '/super-admin/transactions/all/TB-CFR-000001?source=owner_cash_float'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Owner Cash\/Float transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(mockGetAdminCf).not.toHaveBeenCalled();
    expect(mockGetOwnerCf).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-CFR-000001')).toBeNull();

    cleanup();
    mockGetAdminCf.mockRejectedValue({
      kind: 'not_found',
      message: 'Owner Cash/Float transaction was not found.',
    });
    renderSa(
      '/super-admin/transactions/all/TB-CFR-009999?businessId=TB-BIZ-000001&source=owner_cash_float'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Owner Cash\/Float transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Owner Cash\/Float transaction was not found/i)
    ).toBeTruthy();
    expect(screen.queryByText('TB-CFR-000001')).toBeNull();
    expect(
      screen.getByRole('button', {
        name: /Back to Completed Owner Cash\/Float/i,
      })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });

  it('shows unavailable for stale/foreign/not-found detail with back/refresh', async () => {
    mockGetAdmin.mockRejectedValue({
      kind: 'not_found',
      message: 'Cash Pickup transaction was not found.',
    });
    renderSa(
      '/super-admin/transactions/all/req-missing?businessId=TB-BIZ-000001&source=cash_pickup'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Cash Pickup transaction unavailable/i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Cash Pickup transaction was not found/i)
    ).toBeTruthy();
    expect(screen.queryByText('req-done-1')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Back to Completed Cash Pickup/i })
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });
});
