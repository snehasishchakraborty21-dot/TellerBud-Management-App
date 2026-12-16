/** @vitest-environment jsdom */
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdateStore = vi.fn();
const mockReloadStore = vi.fn();
const mockListCities = vi.fn();
const mockUpdateBooth = vi.fn();
const mockReloadBooth = vi.fn();

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'business_owner',
    authSource: 'firebase' as const,
    uid: 'owner-uid-1',
    businessOwnerId: 'TB-BO-000001',
    businessId: 'biz-1',
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../../services/businessStoresService', () => ({
  updateBusinessStore: (...args: unknown[]) => mockUpdateStore(...args),
  reloadBusinessStore: (...args: unknown[]) => mockReloadStore(...args),
  listPublicOperatingCities: (...args: unknown[]) => mockListCities(...args),
}));

vi.mock('../../services/businessBoothsService', () => ({
  updateBusinessBooth: (...args: unknown[]) => mockUpdateBooth(...args),
  reloadBusinessBooth: (...args: unknown[]) => mockReloadBooth(...args),
}));

import { OwnerEditBoothModal } from './OwnerEditBoothModal';
import { OwnerEditStoreModal } from './OwnerEditStoreModal';

const store = {
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  storeNumber: '001',
  storeCode: 'CAI',
  cityId: 'city-lusaka',
  cityName: 'Lusaka',
  province: 'Lusaka',
  physicalAddress: '12 Cairo Road',
  status: 'Active',
  boothCount: 1,
  assignedStaffCount: 0,
  assignedDeviceCount: 0,
  version: 2,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const booth = {
  boothId: 'TB-BTH-000001',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothName: 'Window 1',
  boothNumber: '01',
  status: 'Active',
  assignedStaffNames: [],
  assignedStaffIds: [],
  assignedDeviceNames: [],
  assignedDeviceIds: [],
  version: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.currentUser = {
    role: 'business_owner',
    authSource: 'firebase',
    uid: 'owner-uid-1',
    businessOwnerId: 'TB-BO-000001',
    businessId: 'biz-1',
  };
});

beforeEach(() => {
  mockReloadStore.mockResolvedValue(store);
  mockReloadBooth.mockResolvedValue(booth);
  mockListCities.mockResolvedValue({
    cities: [
      { cityId: 'city-lusaka', cityName: 'Lusaka', province: 'Lusaka' },
      { cityId: 'city-ndola', cityName: 'Ndola', province: 'Copperbelt' },
    ],
  });
});

describe('OwnerEditStoreModal', () => {
  it('sends expectedVersion 0 from a freshly loaded legacy/new store', async () => {
    mockReloadStore.mockResolvedValue({ ...store, version: 0 });
    mockUpdateStore.mockResolvedValue({
      store: { ...store, storeName: 'Cairo Road North', version: 1 },
      created: true,
    });
    const onUpdated = vi.fn();
    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => expect(mockReloadStore).toHaveBeenCalled());
    expect(screen.getByText(/version 0/i)).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Cairo Road North' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );
    await waitFor(() => {
      expect(mockUpdateStore).toHaveBeenCalledWith(
        expect.objectContaining({ expectedVersion: 0 })
      );
    });
    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
  });

  it('loads store + cities, submits changed fields with expectedVersion, blocks duplicate taps', async () => {
    const onUpdated = vi.fn();
    let resolveUpdate: (v: unknown) => void = () => undefined;
    mockUpdateStore.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        })
    );

    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    await waitFor(() => {
      expect(mockReloadStore).toHaveBeenCalledWith('TB-STR-000001');
      expect(mockListCities).toHaveBeenCalled();
    });

    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Cairo Road North' },
    });

    const form = screen.getByRole('button', { name: /Save changes/i }).closest(
      'form'
    )!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(mockUpdateStore).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdateStore).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      expectedVersion: 2,
      changes: { storeName: 'Cairo Road North' },
    });

    resolveUpdate({
      store: { ...store, storeName: 'Cairo Road North', version: 3 },
      created: true,
    });
    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(
        expect.objectContaining({ storeName: 'Cairo Road North' }),
        true
      );
    });
  });

  it('second edit uses incremented version from a fresh reload', async () => {
    const onUpdated = vi.fn();
    mockReloadStore.mockResolvedValue({ ...store, version: 2 });
    mockUpdateStore.mockResolvedValue({
      store: { ...store, storeName: 'Cairo Road North', version: 3 },
      created: true,
    });

    const { unmount } = render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => expect(screen.getByText(/version 2/i)).toBeTruthy());
    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Cairo Road North' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );
    await waitFor(() => {
      expect(mockUpdateStore).toHaveBeenCalledWith(
        expect.objectContaining({ expectedVersion: 2 })
      );
      expect(onUpdated).toHaveBeenCalledTimes(1);
    });

    unmount();
    mockReloadStore.mockResolvedValue({
      ...store,
      storeName: 'Cairo Road North',
      version: 3,
    });
    mockUpdateStore.mockResolvedValue({
      store: { ...store, storeName: 'Cairo Road Final', version: 4 },
      created: true,
    });
    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => expect(screen.getByText(/version 3/i)).toBeTruthy());
    fireEvent.change(screen.getByDisplayValue('Cairo Road North'), {
      target: { value: 'Cairo Road Final' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );
    await waitFor(() => {
      expect(mockUpdateStore).toHaveBeenLastCalledWith(
        expect.objectContaining({
          expectedVersion: 3,
          changes: { storeName: 'Cairo Road Final' },
        })
      );
    });
  });

  it('blocks Save with Refresh when reload cannot provide a valid version', async () => {
    mockReloadStore.mockReset();
    mockReloadStore.mockRejectedValue({
      kind: 'service_unavailable',
      message:
        'Store response was missing a valid version. Refresh and try again.',
    });
    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/version/i);
    });
    expect(screen.getByRole('button', { name: /^Refresh$/i })).toBeTruthy();
    expect(
      (
        screen.getByRole('button', { name: /Save changes/i }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });

  it('does not claim a new update on no-op Save', async () => {
    const onUpdated = vi.fn();
    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => expect(mockReloadStore).toHaveBeenCalled());

    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );

    await waitFor(() => {
      expect(screen.getByText(/No changes to save/i)).toBeTruthy();
    });
    expect(mockUpdateStore).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('reloads saved store on stale-version abort', async () => {
    mockReloadStore.mockReset();
    mockReloadStore
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({
        ...store,
        storeName: 'ServerSide Store',
        version: 5,
      });
    mockUpdateStore.mockRejectedValue({
      kind: 'aborted',
      message: 'Store changed',
      details: { reason: 'stale_store_version', currentVersion: 5 },
    });

    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Cairo Road')).toBeTruthy();
    });

    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Local Edit' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('ServerSide Store')).toBeTruthy();
    });
    expect(screen.getByText(/stale-version abort/i).textContent).toMatch(
      /Review/
    );
  });

  it('reconciles ambiguous network only when version advanced and fields match', async () => {
    const onUpdated = vi.fn();
    mockReloadStore.mockReset();
    mockReloadStore
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({
        ...store,
        storeName: 'Cairo Road North',
        version: 3,
      });
    mockUpdateStore.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });

    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Cairo Road')).toBeTruthy();
    });

    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Cairo Road North' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );

    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(
        expect.objectContaining({
          storeName: 'Cairo Road North',
          version: 3,
        }),
        true
      );
    });
    expect(mockUpdateStore).toHaveBeenCalledTimes(1);
  });

  it('shows Result unconfirmed when ambiguous reread version did not advance', async () => {
    mockReloadStore.mockReset();
    mockReloadStore
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({
        ...store,
        storeName: 'Never Applied',
        version: 2,
      });
    mockUpdateStore.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });

    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Cairo Road')).toBeTruthy();
    });

    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Never Applied' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(
        /Result unconfirmed/i
      );
    });
  });

  it('discards success after session switch', async () => {
    let resolveUpdate: (v: unknown) => void = () => undefined;
    mockUpdateStore.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        })
    );
    const onUpdated = vi.fn();
    const { rerender } = render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => expect(mockReloadStore).toHaveBeenCalled());

    fireEvent.change(screen.getByDisplayValue('Cairo Road'), {
      target: { value: 'Switched Away' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );
    await waitFor(() => expect(mockUpdateStore).toHaveBeenCalled());

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'owner-uid-2',
      businessId: 'biz-2',
    };
    rerender(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );

    resolveUpdate({
      store: { ...store, storeName: 'Switched Away', version: 9 },
      created: true,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('populates city selector from live operating cities', async () => {
    render(
      <OwnerEditStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );
    await waitFor(() => expect(mockListCities).toHaveBeenCalled());
    // CityDropdown shows selected city from live listPublicOperatingCities.
    await waitFor(() => {
      expect(screen.getByText('Lusaka (Lusaka)')).toBeTruthy();
    });
  });
});

describe('OwnerEditBoothModal', () => {
  it('loads booth, submits boothName with expectedVersion, blocks duplicate taps', async () => {
    const onUpdated = vi.fn();
    let resolveUpdate: (v: unknown) => void = () => undefined;
    mockUpdateBooth.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        })
    );

    render(
      <OwnerEditBoothModal
        storeId="TB-STR-000001"
        boothId="TB-BTH-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => {
      expect(mockReloadBooth).toHaveBeenCalledWith({
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
      });
    });

    fireEvent.change(screen.getByDisplayValue('Window 1'), {
      target: { value: 'Window 2' },
    });
    const form = screen.getByRole('button', { name: /Save changes/i }).closest(
      'form'
    )!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(mockUpdateBooth).toHaveBeenCalledTimes(1));
    expect(mockUpdateBooth).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      expectedVersion: 1,
      changes: { boothName: 'Window 2' },
    });

    resolveUpdate({
      booth: { ...booth, boothName: 'Window 2', version: 2 },
      created: true,
    });
    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(
        expect.objectContaining({ boothName: 'Window 2' }),
        true
      );
    });
  });

  it('does not claim a new update on booth no-op Save', async () => {
    const onUpdated = vi.fn();
    render(
      <OwnerEditBoothModal
        storeId="TB-STR-000001"
        boothId="TB-BTH-000001"
        onClose={vi.fn()}
        onUpdated={onUpdated}
      />
    );
    await waitFor(() => expect(mockReloadBooth).toHaveBeenCalled());
    fireEvent.submit(
      screen.getByRole('button', { name: /Save changes/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByText(/No changes to save/i)).toBeTruthy();
    });
    expect(mockUpdateBooth).not.toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });
});
