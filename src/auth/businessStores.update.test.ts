import { describe, expect, it } from 'vitest';
import {
  buildOwnerStoreUpdateChanges,
  isStaleStoreVersionError,
  mapBusinessStoresError,
  ownerStoreUpdateChangesAreEmpty,
  parseBusinessStoreListItem,
  parseUpdateBusinessStoreResponse,
  readRequiredStoreVersion,
  storeMatchesIntendedUpdate,
} from './businessStores';

const baseStore = {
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
  version: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('Owner store update parsers and payloads', () => {
  it('parses authoritative version 0 from list/create items', () => {
    expect(parseBusinessStoreListItem(baseStore).version).toBe(0);
    expect(
      parseBusinessStoreListItem({ ...baseStore, version: 3 }).version
    ).toBe(3);
  });

  it('rejects missing or malformed version instead of inventing 0', () => {
    expect(() =>
      parseBusinessStoreListItem({ ...baseStore, version: undefined })
    ).toThrow(/version/i);
    expect(() =>
      parseBusinessStoreListItem({ ...baseStore, version: -1 })
    ).toThrow(/version/i);
    expect(() => readRequiredStoreVersion(null)).toThrow(/version/i);
    expect(() => readRequiredStoreVersion('0')).toThrow(/version/i);
  });

  it('merges top-level update version onto the store row', () => {
    const parsed = parseUpdateBusinessStoreResponse({
      store: { ...baseStore, version: 3 },
      version: 4,
      created: true,
    });
    expect(parsed.version).toBe(4);
    expect(parsed.store.version).toBe(4);
    expect(parsed.created).toBe(true);
  });

  it('builds only changed allowlisted fields — never cityName/province', () => {
    const loaded = parseBusinessStoreListItem(baseStore);
    const changes = buildOwnerStoreUpdateChanges({
      loaded,
      storeName: 'Cairo Road Renamed',
      cityId: 'city-ndola',
      physicalAddress: '12 Cairo Road',
    });
    expect(changes).toEqual({
      storeName: 'Cairo Road Renamed',
      cityId: 'city-ndola',
    });
    expect(changes).not.toHaveProperty('cityName');
    expect(changes).not.toHaveProperty('province');
    expect(
      ownerStoreUpdateChangesAreEmpty(
        buildOwnerStoreUpdateChanges({
          loaded,
          storeName: 'Cairo Road',
          cityId: 'city-lusaka',
          physicalAddress: '12 Cairo Road',
        })
      )
    ).toBe(true);
  });

  it('maps aborted stale_store_version with details', () => {
    const mapped = mapBusinessStoresError({
      code: 'functions/aborted',
      message: 'Store changed since this request was prepared.',
      details: {
        reason: 'stale_store_version',
        storeId: 'TB-STR-000001',
        expectedVersion: 1,
        currentVersion: 3,
      },
    });
    expect(mapped.kind).toBe('aborted');
    expect(mapped.details).toEqual({
      reason: 'stale_store_version',
      storeId: 'TB-STR-000001',
      expectedVersion: 1,
      currentVersion: 3,
    });
    expect(isStaleStoreVersionError(mapped)).toBe(true);
  });

  it('reconciles intended fields against a reloaded store', () => {
    const saved = parseBusinessStoreListItem({
      ...baseStore,
      storeName: 'New Name',
      version: 5,
    });
    expect(
      storeMatchesIntendedUpdate({
        saved,
        intended: { storeName: 'New Name' },
      })
    ).toBe(true);
    expect(
      storeMatchesIntendedUpdate({
        saved,
        intended: { storeName: 'Other' },
      })
    ).toBe(false);
  });
});
