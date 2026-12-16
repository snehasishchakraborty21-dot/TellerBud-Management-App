import { describe, expect, it } from 'vitest';
import {
  canOwnerArchiveStore,
  describeStoreArchiveBlocker,
  mapBusinessStoresError,
  parseArchiveBusinessStoreResponse,
  storeIsArchivedStatus,
} from './businessStores';

const store = {
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  storeNumber: '001',
  storeCode: 'CAI',
  cityId: 'city-lusaka',
  cityName: 'Lusaka',
  province: 'Lusaka',
  physicalAddress: '12 Cairo Road',
  status: 'Archived',
  boothCount: 0,
  assignedStaffCount: 0,
  assignedDeviceCount: 0,
  version: 2,
  createdAt: null,
};

describe('Owner store archive parsers', () => {
  it('parses archive receipt with version and Archived status', () => {
    const parsed = parseArchiveBusinessStoreResponse({
      store: { ...store, version: 1 },
      version: 2,
      status: 'Archived',
      created: true,
    });
    expect(parsed.status).toBe('Archived');
    expect(parsed.version).toBe(2);
    expect(parsed.store.status).toBe('Archived');
    expect(parsed.created).toBe(true);
  });

  it('rejects archive responses that do not confirm Archived', () => {
    expect(() =>
      parseArchiveBusinessStoreResponse({
        store: { ...store, status: 'Active', version: 1 },
        version: 1,
        status: 'Active',
        created: true,
      })
    ).toThrow(/Archived/i);
  });

  it('only Active stores may show archive in the UI helper', () => {
    expect(canOwnerArchiveStore({ status: 'Active' })).toBe(true);
    expect(canOwnerArchiveStore({ status: 'Inactive' })).toBe(false);
    expect(canOwnerArchiveStore({ status: 'Archived' })).toBe(false);
    expect(storeIsArchivedStatus({ status: 'Archived' })).toBe(true);
  });

  it('maps store archive blockers with review routes', () => {
    const booths = describeStoreArchiveBlocker(
      mapBusinessStoresError({
        code: 'functions/failed-precondition',
        message: 'Cannot archive a Store that still has active Booths.',
        details: {
          reason: 'store_has_active_booths',
          storeId: 'TB-STR-000001',
          activeBoothCount: 2,
        },
      })
    );
    expect(booths?.reviewPath).toBe('/business-owner/organization/stores');
    expect(booths?.reviewLabel).toMatch(/Booths/i);

    const staff = describeStoreArchiveBlocker(
      mapBusinessStoresError({
        code: 'functions/failed-precondition',
        message: 'Cannot archive a Store that still has assigned staff.',
        details: { reason: 'store_has_assigned_staff', storeId: 'TB-STR-000001' },
      })
    );
    expect(staff?.reviewPath).toBe('/business-owner/organization/users');

    const devices = describeStoreArchiveBlocker(
      mapBusinessStoresError({
        code: 'functions/failed-precondition',
        message: 'Cannot archive a Store that still has active devices.',
        details: { reason: 'store_has_active_devices', storeId: 'TB-STR-000001' },
      })
    );
    expect(devices?.reviewPath).toBe('/business-owner/organization/devices');
  });
});
