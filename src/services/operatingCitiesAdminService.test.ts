import { beforeEach, describe, expect, it, vi } from 'vitest';

const callableMock = vi.fn();
const httpsCallableMock = vi.fn(
  (_functions: unknown, _name: string) => callableMock
);
const currentUserRef = { current: { uid: 'sa-uid' } as { uid: string } | null };
const functionsRef = { current: { region: 'us-central1' } };

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    httpsCallableMock(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseAuth: () => ({
    get currentUser() {
      return currentUserRef.current;
    },
  }),
  getFirebaseFunctions: () => functionsRef.current,
}));

const city = {
  cityId: 'CITY-Z27B',
  cityName: 'TEST Step27B City',
  province: 'Lusaka',
  isActive: true,
  displayOrder: 4,
};

describe('operatingCitiesAdminService', () => {
  beforeEach(async () => {
    callableMock.mockReset();
    httpsCallableMock.mockClear();
    currentUserRef.current = { uid: 'sa-uid' };
    const { resetOperatingCityClientState } = await import(
      './operatingCitiesAdminService'
    );
    resetOperatingCityClientState();
  });

  it('lists with an empty request and follows a returned page token', async () => {
    callableMock
      .mockResolvedValueOnce({
        data: { cities: [city], nextPageToken: 'page-2' },
      })
      .mockResolvedValueOnce({
        data: {
          cities: [
            {
              ...city,
              cityId: 'CITY-Z27C',
              cityName: 'TEST Step27B Second',
            },
          ],
          nextPageToken: null,
        },
      });
    const { listOperatingCities } = await import(
      './operatingCitiesAdminService'
    );
    const result = await listOperatingCities();
    expect(httpsCallableMock).toHaveBeenNthCalledWith(
      1,
      functionsRef.current,
      'listOperatingCities'
    );
    expect(callableMock.mock.calls[0][0]).toEqual({});
    expect(callableMock.mock.calls[1][0]).toEqual({
      pageSize: 50,
      pageToken: 'page-2',
    });
    expect(result.cities.map((item) => item.cityId)).toEqual([
      'CITY-Z27B',
      'CITY-Z27C',
    ]);
  });

  it('omits displayOrder on update and does not send status', async () => {
    callableMock.mockResolvedValueOnce({ data: { city } });
    const { updateOperatingCity } = await import(
      './operatingCitiesAdminService'
    );
    await updateOperatingCity({
      cityId: 'CITY-Z27B',
      cityName: 'TEST Step27B City',
      province: 'Lusaka',
    });
    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'updateOperatingCity'
    );
    expect(callableMock).toHaveBeenCalledWith({
      cityId: 'CITY-Z27B',
      cityName: 'TEST Step27B City',
      province: 'Lusaka',
    });
    expect(callableMock.mock.calls[0][0]).not.toHaveProperty('displayOrder');
    expect(callableMock.mock.calls[0][0]).not.toHaveProperty('isActive');
  });

  it('sends canonical province names and rejects free-text provinces', async () => {
    callableMock.mockResolvedValueOnce({ data: { city } });
    const { createOperatingCity } = await import(
      './operatingCitiesAdminService'
    );
    await createOperatingCity({
      cityId: 'city-z27b',
      cityName: 'TEST Step27B City',
      province: 'North Western',
      isActive: true,
    });
    expect(callableMock).toHaveBeenCalledWith({
      cityId: 'CITY-Z27B',
      cityName: 'TEST Step27B City',
      province: 'North-Western',
      isActive: true,
    });

    await expect(
      createOperatingCity({
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Atlantis',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
  });

  it('reconciles an ambiguous create by rereading the list without a second create', async () => {
    callableMock
      .mockRejectedValueOnce({
        code: 'functions/unavailable',
        message: 'network',
      })
      .mockResolvedValueOnce({
        data: { cities: [city], nextPageToken: null },
      });
    const { createOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const outcome = await createOperatingCityWithReconcile({
      cityId: 'CITY-Z27B',
      cityName: 'TEST Step27B City',
      province: 'Lusaka',
      isActive: true,
    });
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.reconciled).toBe(true);
      expect(outcome.city.cityId).toBe('CITY-Z27B');
    }
    const names = httpsCallableMock.mock.calls.map((call) => call[1]);
    expect(names).toEqual(['createOperatingCity', 'listOperatingCities']);
  });

  it('does not treat a conflicting create as success after an ambiguous reread miss', async () => {
    callableMock.mockRejectedValueOnce({
      code: 'functions/already-exists',
      message: 'City ID already exists with different details.',
    });
    const { createOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const outcome = await createOperatingCityWithReconcile({
      cityId: 'CITY-Z27B',
      cityName: 'Different name',
      province: 'Lusaka',
    });
    expect(outcome).toMatchObject({
      ok: false,
      error: { kind: 'already_exists' },
    });
    expect(httpsCallableMock.mock.calls.map((call) => call[1])).toEqual([
      'createOperatingCity',
    ]);
  });

  it('blocks a second in-flight mutation for the same city', async () => {
    let release: (value: unknown) => void = () => undefined;
    callableMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    const { updateOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const first = updateOperatingCityWithReconcile(
      {
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Lusaka',
      },
      city
    );
    const second = await updateOperatingCityWithReconcile(
      {
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Lusaka',
      },
      city
    );
    expect(second.ok).toBe(false);
    expect(second).toMatchObject({
      ok: false,
      error: { message: expect.stringMatching(/already in progress/) },
    });
    release({ data: { city } });
    const finished = await first;
    expect(finished.ok).toBe(true);
    expect(callableMock).toHaveBeenCalledTimes(1);
  });

  it('sends only cityId for activate and deactivate', async () => {
    callableMock
      .mockResolvedValueOnce({ data: { city: { ...city, isActive: true } } })
      .mockResolvedValueOnce({ data: { city: { ...city, isActive: false } } });
    const { activateOperatingCity, deactivateOperatingCity } = await import(
      './operatingCitiesAdminService'
    );
    await activateOperatingCity('city-z27b');
    await deactivateOperatingCity('CITY-Z27B');
    expect(httpsCallableMock.mock.calls.map((call) => call[1])).toEqual([
      'activateOperatingCity',
      'deactivateOperatingCity',
    ]);
    expect(callableMock.mock.calls[0][0]).toEqual({ cityId: 'CITY-Z27B' });
    expect(callableMock.mock.calls[1][0]).toEqual({ cityId: 'CITY-Z27B' });
  });

  it('sends an explicit null displayOrder and otherwise retains omission', async () => {
    callableMock.mockResolvedValueOnce({
      data: { city: { ...city, displayOrder: null } },
    });
    const { updateOperatingCity } = await import(
      './operatingCitiesAdminService'
    );
    await updateOperatingCity({
      cityId: 'CITY-Z27B',
      cityName: 'TEST Step27B City',
      province: 'Lusaka',
      displayOrder: null,
    });
    expect(callableMock.mock.calls[0][0]).toEqual({
      cityId: 'CITY-Z27B',
      cityName: 'TEST Step27B City',
      province: 'Lusaka',
      displayOrder: null,
    });
  });

  it('marks an identical create retry as idempotent', async () => {
    callableMock.mockResolvedValueOnce({ data: { city } });
    const { createOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const outcome = await createOperatingCityWithReconcile(
      {
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Lusaka',
        isActive: true,
      },
      [city]
    );
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.idempotent).toBe(true);
    expect(callableMock).toHaveBeenCalledTimes(1);
  });

  it('does not repeat an ambiguous update when the list reread does not confirm it', async () => {
    callableMock
      .mockRejectedValueOnce({
        code: 'functions/deadline-exceeded',
        message: 'timeout',
      })
      .mockResolvedValueOnce({
        data: { cities: [city], nextPageToken: null },
      });
    const { updateOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const outcome = await updateOperatingCityWithReconcile(
      {
        cityId: 'CITY-Z27B',
        cityName: 'Renamed City',
        province: 'Lusaka',
      },
      city
    );
    expect(outcome).toMatchObject({
      ok: false,
      needsRefresh: true,
      error: { kind: 'ambiguous' },
    });
    expect(httpsCallableMock.mock.calls.map((call) => call[1])).toEqual([
      'updateOperatingCity',
      'listOperatingCities',
    ]);
  });

  it('discards a mutation result when the Super Admin session changes', async () => {
    callableMock.mockImplementationOnce(async () => {
      currentUserRef.current = { uid: 'sa-uid-2' };
      return { data: { city } };
    });
    const { updateOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const outcome = await updateOperatingCityWithReconcile(
      {
        cityId: 'CITY-Z27B',
        cityName: 'TEST Step27B City',
        province: 'Lusaka',
      },
      city
    );
    expect(outcome).toMatchObject({
      ok: false,
      error: { code: 'session-changed' },
    });
    expect(httpsCallableMock.mock.calls.map((call) => call[1])).toEqual([
      'updateOperatingCity',
    ]);
  });

  it('marks activate of an already active city as idempotent', async () => {
    callableMock.mockResolvedValueOnce({ data: { city } });
    const { activateOperatingCityWithReconcile } = await import(
      './operatingCitiesAdminService'
    );
    const outcome = await activateOperatingCityWithReconcile(
      'CITY-Z27B',
      city
    );
    expect(outcome.ok).toBe(true);
    if (outcome.ok) expect(outcome.idempotent).toBe(true);
  });
});
