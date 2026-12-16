/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const mockGetStore = vi.fn();

vi.mock('../../services/businessAdminStoresService', () => ({
  getBusinessAdminStore: (...args: unknown[]) => mockGetStore(...args),
}));

import { BusinessAdminStoreDetailPanel } from './BusinessAdminStoreDetailPanel';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BusinessAdminStoreDetailPanel status handling', () => {
  it('shows Store unavailable when the saved status cannot be read', async () => {
    mockGetStore.mockRejectedValue({
      kind: 'invalid_argument',
      message: 'Invalid getBusinessAdminStore response.',
    });
    render(
      <BusinessAdminStoreDetailPanel
        storeId="TB-STR-000001"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('Store unavailable')).toBeTruthy();
    });
    expect(
      screen.getByText('Invalid getBusinessAdminStore response.')
    ).toBeTruthy();
    expect(screen.queryByText('Active')).toBeNull();
  });

  it('shows a valid Archived status', async () => {
    mockGetStore.mockResolvedValue({
      store: {
        storeId: 'TB-STR-000002',
        storeName: 'Archived Store',
        storeNumber: '002',
        storeCode: 'ARC',
        cityId: null,
        cityName: null,
        province: null,
        physicalAddress: null,
        status: 'Archived',
        boothCount: 0,
        assignedStaffCount: 0,
        assignedDeviceCount: null,
        version: 1,
        createdAt: null,
      },
    });
    render(
      <BusinessAdminStoreDetailPanel
        storeId="TB-STR-000002"
        onBack={() => undefined}
      />
    );
    await waitFor(() => {
      expect(screen.getByText('Archived Store')).toBeTruthy();
    });
    expect(screen.getByText('Archived')).toBeTruthy();
    expect(screen.queryByText('Store unavailable')).toBeNull();
  });
});
