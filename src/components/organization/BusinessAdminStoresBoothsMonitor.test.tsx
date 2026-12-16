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

const mockListStores = vi.fn();
const mockListBooths = vi.fn();

vi.mock('../../services/businessAdminStoresService', () => ({
  listBusinessAdminStoresPage: (...args: unknown[]) => mockListStores(...args),
}));

vi.mock('../../services/businessAdminBoothsService', () => ({
  listBusinessAdminBoothsPage: (...args: unknown[]) => mockListBooths(...args),
}));

import { BusinessAdminStoresBoothsMonitor } from './BusinessAdminStoresBoothsMonitor';

function renderMonitor() {
  return render(
    <MemoryRouter>
      <BusinessAdminStoresBoothsMonitor />
    </MemoryRouter>
  );
}

function requestedStatuses(mock: ReturnType<typeof vi.fn>): unknown[] {
  return mock.mock.calls.map((call) => (call[0] as { status?: unknown }).status);
}

beforeEach(() => {
  mockListStores.mockResolvedValue({
    stores: [
      {
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        storeNumber: '001',
        storeCode: 'CAI',
        cityId: null,
        cityName: 'Lusaka',
        province: null,
        physicalAddress: null,
        status: 'Active',
        boothCount: 1,
        assignedStaffCount: 0,
        assignedDeviceCount: 0,
        version: 1,
        createdAt: null,
      },
    ],
    nextPageToken: null,
  });
  mockListBooths.mockResolvedValue({
    booths: [
      {
        boothId: 'TB-BTH-000001',
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        boothName: 'Booth A',
        boothNumber: 'A',
        status: 'Active',
        assignedStaffNames: [],
        assignedStaffIds: [],
        assignedDeviceNames: null,
        assignedDeviceIds: null,
        version: 1,
        createdAt: null,
      },
    ],
    nextPageToken: null,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BusinessAdminStoresBoothsMonitor status filters', () => {
  it('offers Active, Inactive, and Archived and never Suspended', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(screen.getByText('Cairo Road')).toBeTruthy();
    });

    const storeFilter = screen.getByLabelText('Store status filter');
    const storeOptions = Array.from(storeFilter.querySelectorAll('option')).map(
      (option) => option.value
    );
    expect(storeOptions).toEqual(['ALL', 'Active', 'Inactive', 'Archived']);
    expect(storeOptions).not.toContain('Suspended');
    expect(screen.queryByRole('option', { name: 'Suspended' })).toBeNull();

    fireEvent.click(screen.getByText('Cairo Road'));
    await waitFor(() => {
      expect(screen.getByLabelText('Booth status filter')).toBeTruthy();
    });
    const boothFilter = screen.getByLabelText('Booth status filter');
    const boothOptions = Array.from(boothFilter.querySelectorAll('option')).map(
      (option) => option.value
    );
    expect(boothOptions).toEqual(['ALL', 'Active', 'Inactive', 'Archived']);
    expect(boothOptions).not.toContain('Suspended');
  });

  it('requests Active, Inactive, and Archived store and booth filters', async () => {
    renderMonitor();
    await waitFor(() => {
      expect(mockListStores).toHaveBeenCalled();
    });
    expect(requestedStatuses(mockListStores)).toEqual([null]);

    const storeFilter = screen.getByLabelText('Store status filter');
    for (const status of ['Active', 'Inactive', 'Archived']) {
      fireEvent.change(storeFilter, { target: { value: status } });
      await waitFor(() => {
        expect(requestedStatuses(mockListStores)).toContain(status);
      });
    }

    fireEvent.change(storeFilter, { target: { value: 'ALL' } });
    await waitFor(() => {
      expect(screen.getByText('Cairo Road')).toBeTruthy();
    });
    fireEvent.click(screen.getByText('Cairo Road'));
    await waitFor(() => {
      expect(mockListBooths).toHaveBeenCalled();
    });

    const boothFilter = screen.getByLabelText('Booth status filter');
    for (const status of ['Active', 'Inactive', 'Archived']) {
      fireEvent.change(boothFilter, { target: { value: status } });
      await waitFor(() => {
        expect(requestedStatuses(mockListBooths)).toContain(status);
      });
    }

    const sent = [
      ...requestedStatuses(mockListStores),
      ...requestedStatuses(mockListBooths),
    ];
    expect(sent).not.toContain('Suspended');
    expect(sent.filter((status) => status === 'Active').length).toBeGreaterThan(0);
    expect(sent).toContain('Inactive');
    expect(sent).toContain('Archived');
  });
});
