/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockGetRequests = vi.fn();
const mockGetByRef = vi.fn();

vi.mock('../services/mockAdminService', () => ({
  adminService: {
    getAgentLiquidityRequests: (...args: unknown[]) => mockGetRequests(...args),
    getAgentLiquidityRequestByReference: (...args: unknown[]) =>
      mockGetByRef(...args),
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessService', () => ({
  businessService: {
    getBusinesses: () => [],
    subscribe: () => () => undefined,
  },
}));

vi.mock('../services/businessOwnerPeerCashFloatTransactionsService', () => ({
  listBusinessOwnerCompletedPeerCashFloatPage: vi.fn().mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  }),
  getBusinessOwnerCompletedPeerCashFloat: vi.fn(),
}));

vi.mock('../services/adminPeerCashFloatTransactionsService', () => ({
  listAdminCompletedPeerCashFloatTransactionsPage: vi.fn().mockResolvedValue({
    transactions: [],
    nextPageToken: null,
  }),
  getAdminCompletedPeerCashFloatTransaction: vi.fn(),
}));

const mockBaList = vi.fn();
const mockBaGet = vi.fn();

vi.mock('../services/businessAdminPeerCashFloatService', () => ({
  listBusinessAdminPeerCashFloatRequestsPage: (...args: unknown[]) =>
    mockBaList(...args),
  getBusinessAdminPeerCashFloatRequest: (...args: unknown[]) =>
    mockBaGet(...args),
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

import { AgentLiquidityPage } from './AgentLiquidityPage';
import { AgentLiquidityDetailPage } from './AgentLiquidityDetailPage';

function renderList(path = '/super-admin/operations/agent-to-agent-liquidity') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AgentLiquidityPage />
    </MemoryRouter>
  );
}

function renderDetail(
  path = '/super-admin/operations/agent-to-agent-liquidity/TB-ATL-7001'
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/super-admin/operations/agent-to-agent-liquidity/:reference"
          element={<AgentLiquidityDetailPage />}
        />
        <Route
          path="/super-admin/operations/agent-liquidity/:reference"
          element={<AgentLiquidityDetailPage />}
        />
        <Route
          path="/operations/agent-to-agent-liquidity/:reference"
          element={<AgentLiquidityDetailPage />}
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
  mockGetRequests.mockResolvedValue({
    items: [
      {
        reference: 'TB-ATL-7001',
        status: 'Matching',
        requestingAgentName: 'Mock Agent',
      },
    ],
    total: 1,
    summary: { all: 1 },
  });
  mockGetByRef.mockResolvedValue({
    reference: 'TB-ATL-7001',
    status: 'Matching',
    requestingAgentName: 'Mock Agent',
  });
  mockBaList.mockResolvedValue({
    requests: [
      {
        requestId: 'TB-ATL-000001',
        status: 'searching',
        requestType: 'cash',
        amount: '1500.00',
        amountNgwee: 150000,
        currency: 'ZMW',
        vendorType: null,
        vendorName: null,
        vendorCode: null,
        requester: {
          publicAgentId: 'TB-AGT-000001',
          displayName: 'BA Requester',
          storeId: null,
          storeName: null,
          boothId: null,
          boothName: null,
          businessId: 'TB-BIZ-000001',
        },
        matchedAgent: null,
        createdAt: '2026-08-14T10:00:00.000Z',
        matchedAt: null,
        inProgressAt: null,
        completedAt: null,
        timedOutAt: null,
        cancelledAt: null,
        cancellationReason: null,
        cancelledByPublicAgentId: null,
        noAgentAvailableAt: null,
        receipt: null,
        receiptNote: null,
      },
    ],
    nextPageToken: null,
  });
  mockBaGet.mockResolvedValue({
    request: {
      requestId: 'TB-ATL-000001',
      status: 'searching',
      requestType: 'cash',
      amount: '1500.00',
      amountNgwee: 150000,
      currency: 'ZMW',
      vendorType: null,
      vendorName: null,
      vendorCode: null,
      requester: {
        publicAgentId: 'TB-AGT-000001',
        displayName: 'BA Requester',
        storeId: null,
        storeName: null,
        boothId: null,
        boothName: null,
        businessId: 'TB-BIZ-000001',
      },
      matchedAgent: null,
      createdAt: '2026-08-14T10:00:00.000Z',
      matchedAt: null,
      inProgressAt: null,
      completedAt: null,
      timedOutAt: null,
      cancelledAt: null,
      cancellationReason: null,
      cancelledByPublicAgentId: null,
      noAgentAvailableAt: null,
      receipt: null,
      receiptNote: null,
    },
  });
});

describe('AgentLiquidityPage live Firebase Super Admin', () => {
  it('shows unavailable ops state — no mock rows, export, or service load', async () => {
    renderList();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Agent Liquidity operations unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/no Firebase Super Admin read for in-progress peer/i)
    ).toBeTruthy();
    expect(
      screen.getByRole('link', {
        name: /Completed Transactions → Completed Agent Liquidity/i,
      })
    ).toBeTruthy();
    expect(screen.queryByText('TB-ATL-7001')).toBeNull();
    expect(screen.queryByText('Mock Agent')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(mockGetRequests).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole('heading', {
          name: /Agent Liquidity operations unavailable/i,
        })
        .closest('.w-full')
    ).toBeTruthy();
    expect(document.querySelector('.max-w-xl')).toBeNull();
  });

  it('shows unavailable on alias paths without loading mock detail', async () => {
    renderDetail('/super-admin/operations/agent-liquidity/TB-ATL-7001');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Agent Liquidity operations unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText('TB-ATL-7001')).toBeNull();
    expect(screen.queryByText('Mock Agent')).toBeNull();
  });

  it('shows unavailable detail for deep-linked operations reference', async () => {
    renderDetail();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /Agent Liquidity operations unavailable/i,
        })
      ).toBeTruthy();
    });
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(
      screen.getByRole('link', {
        name: /Completed Transactions → Completed Agent Liquidity/i,
      })
    ).toBeTruthy();
  });

  it('preserves demo Agent-to-Agent Liquidity for local Super Admin', async () => {
    authState.currentUser = {
      role: 'super_admin',
      authSource: 'local',
    };
    renderList();
    await waitFor(() => {
      expect(mockGetRequests).toHaveBeenCalled();
    });
    expect(
      screen.queryByRole('heading', {
        name: /Agent Liquidity operations unavailable/i,
      })
    ).toBeNull();
  });

  it('keeps live Owner completed peer monitor on Owner ops route', async () => {
    authState.currentUser = {
      role: 'business_owner',
      authSource: 'firebase',
    };
    renderList('/business-owner/operations/agent-to-agent-liquidity');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Completed Agent Liquidity' })
      ).toBeTruthy();
    });
    expect(mockGetRequests).not.toHaveBeenCalled();
  });
});

describe('AgentLiquidityPage live Firebase Business Admin', () => {
  it('wires BA peer request monitoring — not Owner/SA/Agent mock ops', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
    };
    renderList('/business-owner/operations/agent-to-agent-liquidity');
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    });
    expect(mockBaList).toHaveBeenCalled();
    expect(mockGetRequests).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/Requests from your business/i).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', {
        name: /Completed Transactions → Completed Agent Liquidity/i,
      })
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Export/i })).toBeNull();
    expect(
      screen.queryByRole('heading', { name: /^Agent Liquidity unavailable$/i })
    ).toBeNull();
  });

  it('loads BA detail via getBusinessAdminPeerCashFloatRequest without mock', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'firebase',
    };
    render(
      <MemoryRouter
        initialEntries={[
          '/business-owner/operations/agent-to-agent-liquidity/TB-ATL-000001',
        ]}
      >
        <Routes>
          <Route
            path="/business-owner/operations/agent-to-agent-liquidity/:reference"
            element={<AgentLiquidityDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByText('TB-ATL-000001')).toBeTruthy();
    });
    expect(mockBaGet).toHaveBeenCalledWith('TB-ATL-000001');
    expect(mockGetByRef).not.toHaveBeenCalled();
    expect(screen.queryByText('Mock Agent')).toBeNull();
    expect(screen.getByText(/BA Requester/i)).toBeTruthy();
  });

  it('preserves demo Agent Liquidity for local Business Admin', async () => {
    authState.currentUser = {
      role: 'business_admin',
      authSource: 'local',
    };
    renderList('/business-owner/operations/agent-to-agent-liquidity');
    await waitFor(() => {
      expect(mockGetRequests).toHaveBeenCalled();
    });
    expect(mockBaList).not.toHaveBeenCalled();
  });
});
