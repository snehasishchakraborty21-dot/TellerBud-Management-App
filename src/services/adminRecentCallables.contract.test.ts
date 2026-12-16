import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Step 23I regression: recent SA callable names + allowlisted payloads
 * (Customers, Vendors, Eligibility, Service Modes, fee config, dashboard).
 * Asserts request contract only — response parsing is covered elsewhere.
 */

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({ currentUser: { uid: 'sa-1' } }),
}));

vi.mock('../auth/adminCustomers', () => ({
  mapAdminCustomersError: (err: unknown) => err,
  parseListAdminCustomersResponse: () => ({
    customers: [],
    nextPageToken: null,
  }),
  parseGetAdminCustomerResponse: () => ({ customer: { customerId: 'c1' } }),
}));

vi.mock('../auth/adminVendors', () => ({
  mapAdminVendorsError: (err: unknown) => err,
  parseListAdminVendorsResponse: () => ({
    vendors: [],
    nextPageToken: null,
  }),
  parseGetAdminVendorResponse: () => ({ vendor: { vendorCode: 'airtel' } }),
  parseGetAdminVendorEligibilityResponse: () => ({
    eligibility: { vendorCode: 'airtel' },
  }),
}));

vi.mock('../auth/adminServiceModes', () => ({
  mapAdminServiceModesError: (err: unknown) => err,
  parseListAdminServiceModesResponse: () => ({
    serviceModes: [],
    nextPageToken: null,
  }),
  parseGetAdminServiceModeResponse: () => ({
    serviceMode: { serviceCode: 'cashPickup' },
  }),
}));

vi.mock('../auth/adminRevenueSplit', () => ({
  mapAdminRevenueSplitError: (err: unknown) => err,
  parseGetAdminRevenueSplitSettingsResponse: () => ({
    revenueSplit: { configSource: 'config/reservationFees' },
  }),
}));

vi.mock('../auth/adminDashboardSummary', () => ({
  mapAdminDashboardSummaryError: (err: unknown) => err,
  parseGetAdminDashboardSummaryResponse: () => ({
    summary: {
      businessesActiveCount: { state: 'complete', count: 0, definition: 'x' },
    },
  }),
}));

import { getAdminCustomer, listAdminCustomersPage } from './adminCustomersService';
import {
  getAdminVendor,
  getAdminVendorEligibility,
  listAdminVendorsPage,
} from './adminVendorsService';
import {
  getAdminServiceMode,
  listAdminServiceModesPage,
} from './adminServiceModesService';
import { getAdminRevenueSplitSettings } from './adminRevenueSplitService';
import { getAdminDashboardSummary } from './adminDashboardSummaryService';

beforeEach(() => {
  mockCallable.mockReset();
  mockHttpsCallable.mockClear();
  mockCallable.mockResolvedValue({ data: {} });
});

describe('recent SA callable contracts (23I)', () => {
  it('invokes Customers/Vendors/Service Modes/Fee/Dashboard with allowlisted names and payloads', async () => {
    await listAdminCustomersPage({ pageSize: 20 });
    expect(mockHttpsCallable).toHaveBeenLastCalledWith(
      {},
      'listAdminCustomers'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({ pageSize: 20 });

    await getAdminCustomer('uid-1');
    expect(mockHttpsCallable).toHaveBeenLastCalledWith({}, 'getAdminCustomer');
    expect(mockCallable).toHaveBeenLastCalledWith({ customerId: 'uid-1' });

    await listAdminVendorsPage({ pageSize: 20 });
    expect(mockHttpsCallable).toHaveBeenLastCalledWith({}, 'listAdminVendors');
    expect(mockCallable).toHaveBeenLastCalledWith({ pageSize: 20 });

    await getAdminVendor('airtel');
    expect(mockHttpsCallable).toHaveBeenLastCalledWith({}, 'getAdminVendor');
    expect(mockCallable).toHaveBeenLastCalledWith({ vendorCode: 'airtel' });

    await getAdminVendorEligibility({
      vendorCode: 'airtel',
      businessId: 'TB-BIZ-000001',
    });
    expect(mockHttpsCallable).toHaveBeenLastCalledWith(
      {},
      'getAdminVendorEligibility'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({
      vendorCode: 'airtel',
      businessId: 'TB-BIZ-000001',
    });

    await listAdminServiceModesPage({ pageSize: 20 });
    expect(mockHttpsCallable).toHaveBeenLastCalledWith(
      {},
      'listAdminServiceModes'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({ pageSize: 20 });

    await getAdminServiceMode('cashPickup');
    expect(mockHttpsCallable).toHaveBeenLastCalledWith(
      {},
      'getAdminServiceMode'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({
      serviceCode: 'cashPickup',
    });

    await getAdminRevenueSplitSettings();
    expect(mockHttpsCallable).toHaveBeenLastCalledWith(
      {},
      'getAdminRevenueSplitSettings'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({});

    await getAdminDashboardSummary();
    expect(mockHttpsCallable).toHaveBeenLastCalledWith(
      {},
      'getAdminDashboardSummary'
    );
    expect(mockCallable).toHaveBeenLastCalledWith({});
  });
});
