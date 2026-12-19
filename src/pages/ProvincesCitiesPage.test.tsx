/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const authState = vi.hoisted(() => ({
  currentUser: {
    role: 'super_admin' as string,
    authSource: 'firebase' as 'firebase' | 'local',
    uid: 'sa-live-1',
    fullName: 'Live Super Admin',
  },
}));

const mockListOperatingCities = vi.fn();
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockActivate = vi.fn();
const mockDeactivate = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: authState.currentUser }),
}));

vi.mock('../services/operatingCitiesAdminService', () => ({
  listOperatingCities: (...args: unknown[]) => mockListOperatingCities(...args),
  createOperatingCityWithReconcile: (...args: unknown[]) => mockCreate(...args),
  updateOperatingCityWithReconcile: (...args: unknown[]) => mockUpdate(...args),
  activateOperatingCityWithReconcile: (...args: unknown[]) =>
    mockActivate(...args),
  deactivateOperatingCityWithReconcile: (...args: unknown[]) =>
    mockDeactivate(...args),
}));

import { ProvincesCitiesPage } from './ProvincesCitiesPage';

const lusaka = {
  cityId: 'CITY-LSK',
  cityName: 'Lusaka',
  province: 'Lusaka',
  isActive: true,
  displayOrder: 1,
};

const kitwe = {
  cityId: 'CITY-KIT',
  cityName: 'Kitwe',
  province: 'Copperbelt',
  isActive: false,
  displayOrder: 2,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/super-admin/configuration/provinces-cities']}>
      <ProvincesCitiesPage />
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
    uid: 'sa-live-1',
    fullName: 'Live Super Admin',
  };
  mockListOperatingCities.mockResolvedValue({
    cities: [lusaka, kitwe],
    nextPageToken: null,
  });
});

describe('ProvincesCitiesPage', () => {
  it('scopes summary counts and filters to loaded cities', async () => {
    const view = renderPage();
    await screen.findByText('CITY-LSK');
    const root = view.container.firstElementChild as HTMLElement | null;
    expect(root).toBeTruthy();
    expect(root?.className).toMatch(/\bw-full\b/);
    expect(root?.className).not.toMatch(/max-w-|mx-auto/);
    expect(screen.getByText(/Active cities appear in the public picker/)).toBeTruthy();
    expect(screen.getByTestId('summary-loaded-total').textContent).toBe('2');
    expect(screen.getByTestId('summary-loaded-active').textContent).toBe('1');
    expect(screen.getByTestId('summary-loaded-inactive').textContent).toBe('1');
    expect(screen.getByText('Loaded cities')).toBeTruthy();
    expect(screen.getByText(/Showing 2 of 2 loaded cities/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Filter loaded cities by status'), {
      target: { value: 'inactive' },
    });
    expect(screen.queryByText('CITY-LSK')).toBeNull();
    expect(screen.getByText('CITY-KIT')).toBeTruthy();
    expect(screen.getByText(/Showing 1 of 2 loaded cities/)).toBeTruthy();
    expect(screen.getByTestId('summary-loaded-total').textContent).toBe('2');

    fireEvent.change(screen.getByLabelText('Filter loaded cities by province'), {
      target: { value: 'Copperbelt' },
    });
    expect(screen.getByText('Kitwe')).toBeTruthy();
  });

  it('shows an honest empty master collection without creating cities', async () => {
    mockListOperatingCities.mockResolvedValue({
      cities: [],
      nextPageToken: null,
    });
    renderPage();
    await screen.findByText('No operating cities configured yet');
    expect(
      screen.getByText(/master collection is empty. No cities were added automatically/)
    ).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(screen.getByTestId('summary-loaded-total').textContent).toBe('0');
  });

  it('uses a canonical province selector and keeps cityId immutable on edit', async () => {
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: /Add City/i }));
    const province = screen.getByLabelText('Province') as HTMLSelectElement;
    expect(province.tagName).toBe('SELECT');
    expect(
      within(province)
        .getAllByRole('option')
        .map((option) => option.textContent)
    ).toEqual([
      'Select a province',
      'Central',
      'Copperbelt',
      'Eastern',
      'Luapula',
      'Lusaka',
      'Muchinga',
      'Northern',
      'North-Western',
      'Southern',
      'Western',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    const cityId = screen.getByLabelText('City ID') as HTMLInputElement;
    expect(cityId.disabled).toBe(true);
    expect(cityId.value).toBe('CITY-LSK');
    expect(screen.queryByLabelText(/Active on website picker/i)).toBeNull();
    expect(screen.getByText(/Status stays Active/)).toBeTruthy();
  });

  it('omits displayOrder when saving an edit', async () => {
    mockUpdate.mockResolvedValue({
      ok: true,
      city: { ...lusaka, cityName: 'Lusaka City' },
    });
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'Lusaka City' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate.mock.calls[0][0]).toEqual({
      cityId: 'CITY-LSK',
      cityName: 'Lusaka City',
      province: 'Lusaka',
    });
    expect(mockUpdate.mock.calls[0][0]).not.toHaveProperty('displayOrder');
  });

  it('prevents duplicate create submissions', async () => {
    let release: (value: unknown) => void = () => undefined;
    mockCreate.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: /Add City/i }));
    fireEvent.change(screen.getByLabelText('City ID'), {
      target: { value: 'CITY-Z27B' },
    });
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'TEST Step27B City' },
    });
    fireEvent.change(screen.getByLabelText('Province'), {
      target: { value: 'Lusaka' },
    });
    const submit = screen.getByRole('button', { name: 'Create city' });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    release({
      ok: true,
      city: {
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Lusaka',
        isActive: true,
        displayOrder: null,
      },
    });
    await screen.findByText(/Created TEST Step27B City/);
  });

  it('cancels deactivate without calling the mutation', async () => {
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(screen.getByText(/historical records are preserved/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockDeactivate).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Deactivate city' })).toBeNull();
  });

  it('shows conflict results and does not claim success', async () => {
    mockCreate.mockResolvedValue({
      ok: false,
      error: {
        kind: 'already_exists',
        message: 'An active operating city already uses this name.',
      },
    });
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: /Add City/i }));
    fireEvent.change(screen.getByLabelText('City ID'), {
      target: { value: 'CITY-Z27B' },
    });
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'Lusaka' },
    });
    fireEvent.change(screen.getByLabelText('Province'), {
      target: { value: 'Lusaka' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create city' }));
    await screen.findByText(/Conflict: An active operating city already uses this name/);
    expect(screen.queryByText(/Created Lusaka/)).toBeNull();
  });

  it('shows an idempotent create result accurately', async () => {
    mockCreate.mockResolvedValue({
      ok: true,
      idempotent: true,
      city: lusaka,
    });
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: /Add City/i }));
    fireEvent.change(screen.getByLabelText('City ID'), {
      target: { value: 'CITY-LSK' },
    });
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'Lusaka' },
    });
    fireEvent.change(screen.getByLabelText('Province'), {
      target: { value: 'Lusaka' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create city' }));
    await screen.findByText(/already exists with the same details. No additional city was written/);
  });

  it('reports an unconfirmed ambiguous result without a second mutation', async () => {
    mockUpdate.mockResolvedValue({
      ok: false,
      needsRefresh: true,
      error: {
        kind: 'ambiguous',
        message:
          'The city change could not be confirmed. Refresh and verify the result before retrying.',
        needsRefresh: true,
      },
    });
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'Lusaka Updated' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(/could not be confirmed/);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(mockListOperatingCities.mock.calls.length).toBeGreaterThan(1)
    );
  });

  it('ignores a mutation result after the session changes', async () => {
    let release: (value: unknown) => void = () => undefined;
    mockCreate.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    const view = renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: /Add City/i }));
    fireEvent.change(screen.getByLabelText('City ID'), {
      target: { value: 'CITY-Z27B' },
    });
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'TEST Step27B City' },
    });
    fireEvent.change(screen.getByLabelText('Province'), {
      target: { value: 'Lusaka' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create city' }));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));

    authState.currentUser = {
      ...authState.currentUser,
      uid: 'sa-live-2',
    };
    view.rerender(
      <MemoryRouter
        initialEntries={['/super-admin/configuration/provinces-cities']}
      >
        <ProvincesCitiesPage />
      </MemoryRouter>
    );
    release({
      ok: true,
      city: {
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Lusaka',
        isActive: true,
        displayOrder: null,
      },
    });
    await waitFor(() => expect(screen.queryByText('CITY-Z27B')).toBeNull());
    expect(screen.queryByText(/Created TEST Step27B City/)).toBeNull();
  });

  it('shows loading before the loaded city list arrives', async () => {
    let release: (value: unknown) => void = () => undefined;
    mockListOperatingCities.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    renderPage();
    expect(screen.getByText('Loading operating cities…')).toBeTruthy();
    expect(screen.getByTestId('summary-loaded-total').textContent).toBe('—');
    expect(screen.getByTestId('summary-loaded-active').textContent).toBe('—');
    expect(screen.getByTestId('summary-loaded-inactive').textContent).toBe('—');
    expect(screen.getByTestId('summary-loaded-total').textContent).not.toBe('0');
    release({ cities: [lusaka, kitwe], nextPageToken: null });
    await screen.findByText('CITY-LSK');
    expect(screen.queryByText('Loading operating cities…')).toBeNull();
    expect(screen.getByTestId('summary-loaded-total').textContent).toBe('2');
    expect(screen.getByTestId('summary-loaded-active').textContent).toBe('1');
    expect(screen.getByTestId('summary-loaded-inactive').textContent).toBe('1');
  });

  it('says an unset display order remains unset when editing', async () => {
    mockListOperatingCities.mockResolvedValue({
      cities: [
        {
          cityId: 'CITY-T27BC',
          cityName: 'TEST 27B Created City',
          province: 'Southern',
          isActive: true,
          displayOrder: null,
        },
      ],
      nextPageToken: null,
    });
    renderPage();
    await screen.findByText('CITY-T27BC');
    fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
    expect(
      screen.getByText('An unset display order remains unset when editing.')
    ).toBeTruthy();
    expect(screen.queryByText(/Display order is unset is kept/)).toBeNull();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('refreshes the loaded list without creating cities', async () => {
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() =>
      expect(mockListOperatingCities.mock.calls.length).toBeGreaterThan(1)
    );
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('filters loaded cities by search text', async () => {
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.change(screen.getByLabelText('Search loaded cities'), {
      target: { value: 'kitwe' },
    });
    expect(screen.queryByText('CITY-LSK')).toBeNull();
    expect(screen.getByText('CITY-KIT')).toBeTruthy();
    expect(screen.getByText(/Showing 1 of 2 loaded cities/)).toBeTruthy();
    expect(
      screen.getByText(/filters apply only to this loaded set/)
    ).toBeTruthy();
  });

  it('cancels create without calling createOperatingCity', async () => {
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: /Add City/i }));
    fireEvent.change(screen.getByLabelText('City ID'), {
      target: { value: 'CITY-Z27B' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockCreate).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Add City' })).toBeNull();
  });

  it('shows an unchanged update as already matching', async () => {
    mockUpdate.mockResolvedValue({
      ok: true,
      idempotent: true,
      city: lusaka,
    });
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(/already had these details/);
    expect(mockUpdate.mock.calls[0][0]).not.toHaveProperty('isActive');
    expect(mockUpdate.mock.calls[0][0]).not.toHaveProperty('displayOrder');
    expect(mockUpdate.mock.calls[0][0].cityId).toBe('CITY-LSK');
  });

  it('prevents duplicate deactivate confirmations', async () => {
    let release: (value: unknown) => void = () => undefined;
    mockDeactivate.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    const confirm = screen.getByRole('button', { name: 'Confirm deactivate' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(mockDeactivate).toHaveBeenCalledTimes(1));
    expect(mockDeactivate).toHaveBeenCalledWith('CITY-LSK', lusaka);
    release({ ok: true, city: { ...lusaka, isActive: false } });
    await screen.findByText(/Historical location records are preserved/);
  });

  it('does not describe an unconfirmed reread failure as a saved change', async () => {
    mockUpdate.mockResolvedValue({
      ok: false,
      needsRefresh: true,
      error: {
        kind: 'ambiguous',
        message:
          'The city change could not be confirmed. Refresh and verify the result before retrying.',
        needsRefresh: true,
      },
    });
    mockListOperatingCities
      .mockResolvedValueOnce({
        cities: [lusaka, kitwe],
        nextPageToken: null,
      })
      .mockRejectedValueOnce(new Error('refresh failed'));
    renderPage();
    await screen.findByText('CITY-LSK');
    fireEvent.click(screen.getAllByRole('button', { name: /Edit/i })[0]);
    fireEvent.change(screen.getByLabelText('City name'), {
      target: { value: 'Lusaka Updated' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(
      /The change could not be confirmed, and rereading the city list failed/
    );
    expect(
      screen.queryByText(/Last change was saved, but the live list refresh failed/)
    ).toBeNull();
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('requires confirmation before activate and does not mutate on cancel', async () => {
    renderPage();
    await screen.findByText('CITY-KIT');
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }));
    expect(screen.getByRole('dialog', { name: 'Activate city' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockActivate).not.toHaveBeenCalled();
  });
});
