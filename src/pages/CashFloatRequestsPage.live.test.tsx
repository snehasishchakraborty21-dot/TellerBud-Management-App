/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockListAll = vi.fn();
const mockGetList = vi.fn();
const mockGetByRef = vi.fn();
const mockBaList = vi.fn();
const mockBaGet = vi.fn();

vi.mock('../services/businessOwnerCashFloatService', () => ({
  listAllBusinessOwnerCashFloatRequests: (...args: unknown[]) =>
    mockListAll(...args),
  getBusinessOwnerCashFloatRequest: (...args: unknown[]) =>
    mockGetByRef(...args),
  approveBusinessOwnerCashFloatRequestWithReconcile: vi.fn(),
  rejectBusinessOwnerCashFloatRequestWithReconcile: vi.fn(),
  reportBusinessOwnerCashFloatFulfilmentWithReconcile: vi.fn(),
}));

vi.mock('../services/businessAdminCashFloatService', () => ({
  listBusinessAdminCashFloatRequestsPage: (...args: unknown[]) =>
    mockBaList(...args),
  getBusinessAdminCashFloatRequest: (...args: unknown[]) => mockBaGet(...args),
}));

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getCashFloatRequests: (...args: unknown[]) => mockGetList(...args),
    getCashFloatRequestByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
    subscribe: () => () => undefined,
  },
}));

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner' as
      | 'business_owner'
      | 'business_admin'
      | 'super_admin',
    authSource: 'firebase' as 'firebase' | 'local',
    fullName: 'Live Owner',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

import { CashFloatRequestsPage } from './CashFloatRequestsPage';
import { CashFloatRequestDetailPage } from './CashFloatRequestDetailPage';

function renderList(path = '/business-owner/operations/cash-float-requests') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/operations/cash-float-requests"
          element={<CashFloatRequestsPage />}
        />
        <Route
          path="/business-owner/cash-float-requests"
          element={<CashFloatRequestsPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function renderDetail(
  path = '/business-owner/operations/cash-float-requests/TB-CFR-000001'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/business-owner/operations/cash-float-requests/:reference"
          element={<CashFloatRequestDetailPage />}
        />
        <Route
          path="/business-owner/cash-float-requests/:reference"
          element={<CashFloatRequestDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

const BA_ROW = {
  requestId: 'TB-CFR-000001',
  status: 'pending_review' as const,
  requestType: 'cash' as const,
  amountNgwee: 250000,
  amount: '2500.00',
  currency: 'ZMW' as const,
  businessId: 'TB-BIZ-000001',
  recipientOwnerId: 'owner-1',
  createdByPublicAgentId: 'TB-AGT-000001',
  agentDisplayName: 'Synth BoothAgent',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Counter 1',
  servicePointName: null,
  vendorType: null,
  vendorName: null,
  vendorCode: null,
  createdAt: '2026-08-14T10:00:00.000Z',
  decidedAt: null,
  decidedByOwnerId: null,
  rejectionReason: null,
  ownerFulfilment: null,
  agentReceipt: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    fullName: 'Live Owner',
    businessId: 'TB-BIZ-009901',
    businessName: 'Live Agency',
  };
  mockListAll.mockResolvedValue([]);
  mockBaList.mockResolvedValue({ requests: [], nextPageToken: null });
  mockBaGet.mockResolvedValue({ request: BA_ROW });
  mockGetList.mockResolvedValue({
    items: [
      {
        reference: 'TB-CFR-DEMO',
        agentName: 'Demo Agent',
        amount: 8000,
        status: 'Pending Review',
        requestType: 'Float',
      },
    ],
    total: 1,
    summary: { all: 1, pendingReview: 1 },
  });
  mockGetByRef.mockResolvedValue({
    reference: 'TB-CFR-DEMO',
    agentName: 'Demo Agent',
    amount: 8000,
    status: 'Pending Review',
    requestType: 'Float',
    history: [],
  });
});

describe('CashFloatRequestsPage live Firebase Owner', () => {
  it('uses Owner Cash/Float list and never loads mock or BA requests', async () => {
    renderList();
    await waitFor(() => {
      expect(mockListAll).toHaveBeenCalled();
    });
    expect(mockGetList).not.toHaveBeenCalled();
    expect(mockBaList).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
  });
});

describe('CashFloatRequestsPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('uses BA list callables — never Owner list/mutations or mock', async () => {
    mockBaList.mockResolvedValue({
      requests: [BA_ROW],
      nextPageToken: null,
    });
    renderList();
    await waitFor(() => {
      expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    });
    expect(mockBaList).toHaveBeenCalled();
    expect(mockListAll).not.toHaveBeenCalled();
    expect(mockGetList).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
  });

  it('clears demo requests when switching local BA to Firebase BA', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
      fullName: 'Demo Admin',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderList();
    await waitFor(() => {
      expect(mockGetList).toHaveBeenCalled();
    });
    expect(screen.getAllByText('Demo Agent').length).toBeGreaterThan(0);

    mockGetList.mockClear();
    cleanup();
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
    renderList();
    await waitFor(() => {
      expect(mockBaList).toHaveBeenCalled();
    });
    expect(mockGetList).not.toHaveBeenCalled();
    expect(mockListAll).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
  });
});

describe('CashFloatRequestDetailPage live Firebase Owner', () => {
  it('loads Owner get detail with decision controls on a full-width shell', async () => {
    mockGetByRef.mockResolvedValue({ request: BA_ROW });
    renderDetail();
    await waitFor(() => {
      expect(screen.getAllByText('TB-CFR-000001').length).toBeGreaterThan(0);
    });
    expect(mockGetByRef).toHaveBeenCalledWith('TB-CFR-000001');
    expect(mockBaGet).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Approve/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reject/i })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Report Fulfilment/i })
    ).toBeNull();
    expect(
      screen.getAllByText('TB-CFR-000001')[0].closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-6xl')).toBeNull();
  });

  it('loads Owner detail on the cash-float alias route', async () => {
    mockGetByRef.mockResolvedValue({ request: BA_ROW });
    renderDetail('/business-owner/cash-float-requests/TB-CFR-000001');
    await waitFor(() => {
      expect(screen.getAllByText('TB-CFR-000001').length).toBeGreaterThan(0);
    });
    expect(mockGetByRef).toHaveBeenCalledWith('TB-CFR-000001');
    expect(mockBaGet).not.toHaveBeenCalled();
  });

  it('shows Owner not-found without mock substitution', async () => {
    mockGetByRef.mockRejectedValue({
      kind: 'not_found',
      message: 'Cash / Float request was not found for this Business Owner.',
    });
    renderDetail(
      '/business-owner/operations/cash-float-requests/TB-CFR-009999'
    );
    await waitFor(() => {
      expect(screen.getByText(/Cash \/ Float request not found/i)).toBeTruthy();
    });
    expect(mockBaGet).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(
      screen.getByText(/Cash \/ Float request not found/i).closest('.w-full')
    ).toBeTruthy();
  });
});

describe('CashFloatRequestDetailPage live Firebase Business Admin', () => {
  beforeEach(() => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
      fullName: 'Live Admin',
      businessId: 'TB-BIZ-009901',
      businessName: 'Live Agency',
    };
  });

  it('loads BA get detail without Owner callable or mutation controls', async () => {
    renderDetail();
    await waitFor(() => {
      expect(screen.getByText('TB-CFR-000001')).toBeTruthy();
    });
    expect(mockBaGet).toHaveBeenCalledWith('TB-CFR-000001');
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Approve/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Reject/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Report Fulfilment/i })
    ).toBeNull();
    expect(screen.getByText('TB-CFR-000001').closest('.w-full')).toBeTruthy();
    expect(document.querySelector('.max-w-6xl')).toBeNull();
  });

  it('shows unavailable for missing/foreign detail without list-row substitute', async () => {
    mockBaGet.mockRejectedValue({
      kind: 'not_found',
      message: 'Cash / Float request was not found for this Business Admin.',
    });
    renderDetail(
      '/business-owner/operations/cash-float-requests/TB-CFR-009999'
    );
    await waitFor(() => {
      expect(
        screen.getByText(/Cash \/ Float request unavailable/i)
      ).toBeTruthy();
    });
    expect(mockBaGet).toHaveBeenCalled();
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText('Demo Agent')).toBeNull();
    expect(screen.getByRole('button', { name: /Refresh/i })).toBeTruthy();
  });
});

describe('CashFloatRequestsPage demo preservation', () => {
  it('keeps mock Cash/Float for local Owner', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'local',
      fullName: 'Demo Owner',
      businessId: 'BIZ-LUS-001',
      businessName: 'Demo Agency',
    };
    renderList();
    await waitFor(() => {
      expect(mockGetList).toHaveBeenCalled();
    });
    expect(mockListAll).not.toHaveBeenCalled();
    expect(mockBaList).not.toHaveBeenCalled();
    expect(screen.getAllByText('Demo Agent').length).toBeGreaterThan(0);
  });
});
