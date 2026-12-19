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

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

const mockListPage = vi.fn();
const mockGetVendor = vi.fn();
const mockGetEligibility = vi.fn();
const mockListBusinesses = vi.fn();
const mockUpdateVendor = vi.fn();
const mockAddVendor = vi.fn();

vi.mock('../services/adminVendorsService', () => ({
  listAdminVendorsPage: (...args: unknown[]) => mockListPage(...args),
  getAdminVendor: (...args: unknown[]) => mockGetVendor(...args),
  getAdminVendorEligibility: (...args: unknown[]) =>
    mockGetEligibility(...args),
}));

vi.mock('../services/adminBusinessesService', () => ({
  listAllAdminBusinesses: (...args: unknown[]) => mockListBusinesses(...args),
}));

vi.mock('../context/VendorContext', () => ({
  useVendor: () => ({
    vendors: [{ id: 'TB-VND-MTN-001', name: 'Mock MTN' }],
    getVendor: () => undefined,
    updateVendor: (...args: unknown[]) => mockUpdateVendor(...args),
    addNewVendor: (...args: unknown[]) => mockAddVendor(...args),
    toggleVendorStatus: vi.fn(),
    archiveVendor: vi.fn(),
    deleteVendor: vi.fn(),
    eligibilityAuditLog: [],
    saveEligibilityBatch: vi.fn(),
    filters: { search: '', type: 'All', status: 'All', service: 'All' },
    setFilters: vi.fn(),
    sortField: 'lastUpdated',
    setSortField: vi.fn(),
    sortDirection: 'desc',
    setSortDirection: vi.fn(),
    currentPage: 1,
    setCurrentPage: vi.fn(),
    scrollPosition: 0,
    setScrollPosition: vi.fn(),
    resetFilters: vi.fn(),
  }),
  VendorProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

import { VendorsPage } from './VendorsPage';
import { VendorDetailsPage } from './VendorDetailsPage';
import { VendorEligibilityPage } from './VendorEligibilityPage';

function expectLivePageUsesFullWidth(container: HTMLElement) {
  const root = container.firstElementChild as HTMLElement | null;
  expect(root).toBeTruthy();
  expect(root?.className).toMatch(/\bw-full\b/);
  expect(root?.className).not.toMatch(/max-w-|mx-auto/);
}

const vendor = {
  vendorCode: 'MTN-ZM',
  vendorName: 'MTN',
  vendorType: 'mno' as const,
  catalogSource: 'CASH_PICKUP_VENDORS' as const,
};

const bankVendor = {
  vendorCode: 'ZANACO-ZM',
  vendorName: 'Zanaco',
  vendorType: 'bank' as const,
  catalogSource: 'CASH_PICKUP_VENDORS' as const,
};

function eligibilityFixture(overrides: Record<string, unknown> = {}) {
  return {
    vendorCode: 'MTN-ZM',
    vendor,
    platformCatalog: {
      status: 'eligible',
      reason: null,
      vendorType: 'mno',
      vendorName: 'MTN',
    },
    businessApprovedProvider: {
      status: 'unavailable',
      reason:
        'businessId is required to evaluate business-approved-provider state.',
      businessId: null,
      approved: null,
    },
    walkInPurchaseOperationalRule: {
      status: 'eligible',
      reason: null,
      source: 'agent_walk_in_create.resolveWalkInVendor',
    },
    platformServiceMatrix: {
      status: 'unavailable',
      reason: 'No saved per-service platform eligibility matrix.',
    },
    supportedTransactionUsesCatalog: {
      status: 'unavailable',
      reason: 'CASH_PICKUP_VENDORS has no per-vendor supported-uses field.',
    },
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
  authState.currentUser = {
    role: 'super_admin',
    authSource: 'firebase',
    uid: 'sa-uid-1',
    fullName: 'Live Admin',
  };
});

beforeEach(() => {
  mockListPage.mockResolvedValue({
    vendors: [vendor, bankVendor],
    nextPageToken: null,
  });
  mockGetVendor.mockResolvedValue({ vendor });
  mockGetEligibility.mockResolvedValue({
    eligibility: eligibilityFixture(),
  });
  mockListBusinesses.mockResolvedValue([
    {
      businessId: 'TB-BIZ-940001',
      name: 'Vendor Test Biz',
      status: 'Active',
    },
  ]);
});

describe('live Super Admin Vendors + Vendor Eligibility (22W)', () => {
  it('loads live Vendors list via listAdminVendors and supports Load more', async () => {
    mockListPage
      .mockResolvedValueOnce({
        vendors: [vendor],
        nextPageToken: 'page-2',
      })
      .mockResolvedValueOnce({
        vendors: [bankVendor],
        nextPageToken: null,
      });

    const { container } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/vendors']}>
        <VendorsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('MTN-ZM')).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(screen.queryByText(/Live Firebase Super Admin catalog/i)).toBeNull();
    expect(screen.getAllByText('CASH_PICKUP_VENDORS').length).toBeGreaterThan(0);
    expect(screen.queryByText(/Add Vendor|Create|Archive|Export/i)).toBeNull();
    expect(mockUpdateVendor).not.toHaveBeenCalled();
    expect(mockAddVendor).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    await waitFor(() => {
      expect(screen.getByText('ZANACO-ZM')).toBeTruthy();
    });
    expect(mockListPage).toHaveBeenLastCalledWith({
      pageSize: 20,
      pageToken: 'page-2',
    });
  });

  it('loads detail via getAdminVendor and shows missing vendor', async () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/vendors/MTN-ZM']}
      >
        <Routes>
          <Route
            path="/super-admin/configuration/vendors/:vendorId"
            element={<VendorDetailsPage />}
          />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(mockGetVendor).toHaveBeenCalledWith('MTN-ZM');
    });
    expectLivePageUsesFullWidth(container);
    expect(screen.getByRole('heading', { name: 'MTN' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Catalog facts/i })).toBeTruthy();
    expect(screen.getByText('CASH_PICKUP_VENDORS')).toBeTruthy();
    expect(
      screen.getByText(/Catalog membership is separate from eligibility/i)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Edit|Activate|Archive|Delete/i })).toBeNull();
    cleanup();

    mockGetVendor.mockRejectedValueOnce({
      kind: 'not_found',
      message: 'Vendor not found.',
    });
    const notFound = render(
      <MemoryRouter
        initialEntries={['/configuration/vendors/TB-VND-MTN-001']}
      >
        <Routes>
          <Route
            path="/configuration/vendors/:vendorId"
            element={<VendorDetailsPage />}
          />
        </Routes>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Vendor not found/i })).toBeTruthy();
    });
    expectLivePageUsesFullWidth(notFound.container);
  });

  it('shows all eligibility dimensions and business selection reset', async () => {
    const { container } = render(
      <MemoryRouter
        initialEntries={[
          '/super-admin/configuration/vendor-eligibility?vendorCode=MTN-ZM',
        ]}
      >
        <VendorEligibilityPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Platform catalog')).toBeTruthy();
    });
    expectLivePageUsesFullWidth(container);
    expect(
      screen.getByText(/Five eligibility dimensions stay distinct/i)
    ).toBeTruthy();
    expect(screen.getByText('Business approved provider')).toBeTruthy();
    expect(screen.getByText('Walk-In purchase')).toBeTruthy();
    expect(screen.getByText('Service eligibility')).toBeTruthy();
    expect(screen.getByText('Supported transactions')).toBeTruthy();

    await waitFor(() => {
      expect(mockGetEligibility).toHaveBeenCalledWith({
        vendorCode: 'MTN-ZM',
        businessId: null,
      });
    });

    mockGetEligibility.mockResolvedValueOnce({
      eligibility: eligibilityFixture({
        businessApprovedProvider: {
          status: 'ineligible',
          reason:
            'Vendor is not on this Business\'s approved Cash Pickup providers list.',
          businessId: 'TB-BIZ-940001',
          approved: false,
        },
      }),
    });

    const businessSelect = screen.getByLabelText(/Business \(for approved-provider\)/i);
    fireEvent.change(businessSelect, {
      target: { value: 'TB-BIZ-940001' },
    });

    await waitFor(() => {
      expect(mockGetEligibility).toHaveBeenCalledWith({
        vendorCode: 'MTN-ZM',
        businessId: 'TB-BIZ-940001',
      });
    });
    await waitFor(() => {
      expect(screen.getByText(/approved: false/i)).toBeTruthy();
    });

    fireEvent.change(businessSelect, {
      target: { value: '' },
    });
    await waitFor(() => {
      expect(mockGetEligibility).toHaveBeenLastCalledWith({
        vendorCode: 'MTN-ZM',
        businessId: null,
      });
    });
  });

  it('discards stale list responses after session key changes', async () => {
    let resolveList: (value: unknown) => void = () => undefined;
    mockListPage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );

    const { rerender } = render(
      <MemoryRouter initialEntries={['/super-admin/configuration/vendors']}>
        <VendorsPage />
      </MemoryRouter>
    );

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-uid-2',
    };
    mockListPage.mockResolvedValueOnce({
      vendors: [bankVendor],
      nextPageToken: null,
    });
    rerender(
      <MemoryRouter initialEntries={['/super-admin/configuration/vendors']}>
        <VendorsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('ZANACO-ZM')).toBeTruthy();
    });

    // Late response for previous session must not overwrite.
    resolveList({ vendors: [vendor], nextPageToken: null });
    await waitFor(() => {
      expect(screen.getByText('ZANACO-ZM')).toBeTruthy();
    });
    expect(screen.queryByText('MTN-ZM')).toBeNull();
  });

  it('preserves local/demo Vendors path and never mutates mock vendors on live', async () => {
    render(
      <MemoryRouter initialEntries={['/super-admin/configuration/vendors']}>
        <VendorsPage />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockListPage).toHaveBeenCalled());
    expect(mockUpdateVendor).not.toHaveBeenCalled();
    expect(mockAddVendor).not.toHaveBeenCalled();

    const { isLiveFirebaseSuperAdminSession } = await import(
      '../auth/liveSuperAdminSession'
    );
    expect(
      isLiveFirebaseSuperAdminSession({
        role: 'super_admin',
        authSource: 'local',
      })
    ).toBe(false);
  });
});
