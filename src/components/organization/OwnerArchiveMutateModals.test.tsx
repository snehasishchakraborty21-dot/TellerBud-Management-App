/** @vitest-environment jsdom */
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockArchiveStore = vi.fn();
const mockReloadStore = vi.fn();
const mockArchiveBooth = vi.fn();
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
  archiveBusinessStore: (...args: unknown[]) => mockArchiveStore(...args),
  reloadBusinessStore: (...args: unknown[]) => mockReloadStore(...args),
}));

vi.mock('../../services/businessBoothsService', () => ({
  archiveBusinessBooth: (...args: unknown[]) => mockArchiveBooth(...args),
  reloadBusinessBooth: (...args: unknown[]) => mockReloadBooth(...args),
}));

import { OwnerArchiveBoothModal } from './OwnerArchiveBoothModal';
import { OwnerArchiveStoreModal } from './OwnerArchiveStoreModal';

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
  boothCount: 0,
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

function renderStoreModal(
  props?: Partial<React.ComponentProps<typeof OwnerArchiveStoreModal>>
) {
  return render(
    <MemoryRouter>
      <OwnerArchiveStoreModal
        storeId="TB-STR-000001"
        onClose={vi.fn()}
        onArchived={vi.fn()}
        {...props}
      />
    </MemoryRouter>
  );
}

function renderBoothModal(
  props?: Partial<React.ComponentProps<typeof OwnerArchiveBoothModal>>
) {
  return render(
    <MemoryRouter>
      <OwnerArchiveBoothModal
        storeId="TB-STR-000001"
        boothId="TB-BTH-000001"
        onClose={vi.fn()}
        onArchived={vi.fn()}
        {...props}
      />
    </MemoryRouter>
  );
}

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
});

describe('OwnerArchiveStoreModal', () => {
  it('confirms Archive with required reason and expectedVersion', async () => {
    const onArchived = vi.fn();
    let resolveArchive: (v: unknown) => void = () => undefined;
    mockArchiveStore.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveArchive = resolve;
        })
    );

    renderStoreModal({ onArchived });
    await waitFor(() => expect(screen.getByText(/version 2/i)).toBeTruthy());
    expect(screen.getByRole('heading', { name: /Archive Store/i })).toBeTruthy();
    expect(screen.getByText(/keeps this Store in history/i)).toBeTruthy();
    expect(screen.getByText(/It is not deleted/i)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\bDeleted\b/);

    const archiveBtn = screen.getByRole('button', { name: /^Archive$/i });
    expect((archiveBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByPlaceholderText(/Why is this Store/i), {
      target: { value: 'Closed for renovation' },
    });
    const form = archiveBtn.closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => expect(mockArchiveStore).toHaveBeenCalledTimes(1));
    expect(mockArchiveStore).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      expectedVersion: 2,
      reason: 'Closed for renovation',
    });

    resolveArchive({
      store: { ...store, status: 'Archived', version: 3 },
      version: 3,
      status: 'Archived',
      created: true,
    });
    await waitFor(() => {
      expect(onArchived).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'Archived', version: 3 }),
        true
      );
    });
  });

  it('shows blocker with review link for active booths', async () => {
    mockArchiveStore.mockRejectedValue({
      kind: 'failed_precondition',
      message: 'Cannot archive a Store that still has active Booths.',
      details: { reason: 'store_has_active_booths', activeBoothCount: 1 },
    });
    renderStoreModal();
    await waitFor(() => expect(mockReloadStore).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText(/Why is this Store/i), {
      target: { value: 'Try archive' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Archive$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByText(/active Booths/i)).toBeTruthy();
    });
    expect(
      screen.getByRole('link', { name: /Review Booths under this Store/i })
    ).toBeTruthy();
  });

  it('reloads on stale version abort', async () => {
    mockReloadStore
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({ ...store, version: 5 });
    mockArchiveStore.mockRejectedValue({
      kind: 'aborted',
      message: 'Store changed',
      details: { reason: 'stale_store_version', currentVersion: 5 },
    });
    renderStoreModal();
    await waitFor(() => expect(screen.getByText(/version 2/i)).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText(/Why is this Store/i), {
      target: { value: 'Stale attempt' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Archive$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByText(/version 5/i)).toBeTruthy();
    });
    expect(screen.getByText(/stale-version abort/i)).toBeTruthy();
  });

  it('reconciles ambiguous network only when reloaded status is Archived', async () => {
    const onArchived = vi.fn();
    mockReloadStore
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce({ ...store, status: 'Archived', version: 3 });
    mockArchiveStore.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });
    renderStoreModal({ onArchived });
    await waitFor(() => expect(mockReloadStore).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText(/Why is this Store/i), {
      target: { value: 'Ambiguous' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Archive$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(onArchived).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'Archived' }),
        false
      );
    });
    expect(mockArchiveStore).toHaveBeenCalledTimes(1);
  });

  it('does not claim success when ambiguous reread is still Active', async () => {
    mockReloadStore.mockReset();
    mockReloadStore
      .mockResolvedValueOnce(store)
      .mockResolvedValueOnce(store);
    mockArchiveStore.mockRejectedValue({
      kind: 'service_unavailable',
      message: 'network unavailable',
    });
    renderStoreModal();
    await waitFor(() => expect(screen.getByDisplayValue('')).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText(/Why is this Store/i), {
      target: { value: 'Still active' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Archive$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(
        /Result unconfirmed/i
      );
    });
  });

  it('discards success after session switch', async () => {
    let resolveArchive: (v: unknown) => void = () => undefined;
    mockArchiveStore.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveArchive = resolve;
        })
    );
    const onArchived = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <OwnerArchiveStoreModal
          storeId="TB-STR-000001"
          onClose={vi.fn()}
          onArchived={onArchived}
        />
      </MemoryRouter>
    );
    await waitFor(() => expect(mockReloadStore).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText(/Why is this Store/i), {
      target: { value: 'Switch away' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Archive$/i }).closest('form')!
    );
    await waitFor(() => expect(mockArchiveStore).toHaveBeenCalled());

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'owner-uid-2',
      businessId: 'biz-2',
    };
    rerender(
      <MemoryRouter>
        <OwnerArchiveStoreModal
          storeId="TB-STR-000001"
          onClose={vi.fn()}
          onArchived={onArchived}
        />
      </MemoryRouter>
    );

    resolveArchive({
      store: { ...store, status: 'Archived', version: 9 },
      version: 9,
      status: 'Archived',
      created: true,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(onArchived).not.toHaveBeenCalled();
  });
});

describe('OwnerArchiveBoothModal', () => {
  it('confirms Archive Booth with reason and expectedVersion, blocks duplicate taps', async () => {
    const onArchived = vi.fn();
    let resolveArchive: (v: unknown) => void = () => undefined;
    mockArchiveBooth.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveArchive = resolve;
        })
    );
    renderBoothModal({ onArchived });
    await waitFor(() => expect(screen.getByText(/version 1/i)).toBeTruthy());
    expect(screen.getByRole('heading', { name: /Archive Booth/i })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/Why is this Booth/i), {
      target: { value: 'Counter retired' },
    });
    const form = screen.getByRole('button', { name: /^Archive$/i }).closest(
      'form'
    )!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => expect(mockArchiveBooth).toHaveBeenCalledTimes(1));
    expect(mockArchiveBooth).toHaveBeenCalledWith({
      storeId: 'TB-STR-000001',
      boothId: 'TB-BTH-000001',
      expectedVersion: 1,
      reason: 'Counter retired',
    });
    resolveArchive({
      booth: { ...booth, status: 'Archived', version: 2 },
      version: 2,
      status: 'Archived',
      created: true,
    });
    await waitFor(() => expect(onArchived).toHaveBeenCalled());
  });

  it('shows staff blocker with Users & Roles review link', async () => {
    mockArchiveBooth.mockRejectedValue({
      kind: 'failed_precondition',
      message: 'Cannot archive a Booth that still has assigned staff.',
      details: { reason: 'booth_has_assigned_staff' },
    });
    renderBoothModal();
    await waitFor(() => expect(mockReloadBooth).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText(/Why is this Booth/i), {
      target: { value: 'Blocked' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: /^Archive$/i }).closest('form')!
    );
    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: /Review Users & Roles/i })
      ).toBeTruthy();
    });
  });
});
