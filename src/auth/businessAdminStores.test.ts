import { describe, expect, it } from 'vitest';
import {
  formatBaStoreDeviceCount,
  parseBusinessAdminStoreView,
  parseGetBusinessAdminStoreResponse,
  parseListBusinessAdminStoresResponse,
} from './businessAdminStores';

describe('businessAdminStores parsers', () => {
  it('keeps device counts null when omitted and reads version 0', () => {
    const parsed = parseBusinessAdminStoreView({
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      storeNumber: '001',
      storeCode: 'CAI',
      status: 'Active',
      version: 0,
    });
    expect(parsed?.assignedDeviceCount).toBeNull();
    expect(parsed?.version).toBe(0);
    expect(formatBaStoreDeviceCount(parsed!.assignedDeviceCount)).toBe('—');
  });

  it('parses returned device counts and version without inventing page totals', () => {
    const list = parseListBusinessAdminStoresResponse({
      stores: [
        {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          status: 'Active',
          assignedDeviceCount: 4,
          boothCount: 2,
          version: 3,
        },
      ],
      nextPageToken: null,
    });
    expect(list.stores[0].assignedDeviceCount).toBe(4);
    expect(list.stores[0].boothCount).toBe(2);
    expect(list.stores[0].version).toBe(3);
  });

  it('keeps Active, Inactive, and Archived store status exactly as returned', () => {
    for (const status of ['Active', 'Inactive', 'Archived'] as const) {
      const parsed = parseBusinessAdminStoreView({
        storeId: 'TB-STR-000002',
        storeName: 'Archived Store',
        status,
        version: 1,
      });
      expect(parsed?.status).toBe(status);
    }
  });

  it('rejects missing and unknown store status instead of displaying Active', () => {
    const base = {
      storeId: 'TB-STR-000001',
      storeName: 'Cairo Road',
      version: 1,
    };
    expect(parseBusinessAdminStoreView(base)).toBeNull();
    expect(parseBusinessAdminStoreView({ ...base, status: '' })).toBeNull();
    expect(parseBusinessAdminStoreView({ ...base, status: 'Suspended' })).toBeNull();
    expect(parseBusinessAdminStoreView({ ...base, status: 'Unknown' })).toBeNull();
    expect(parseBusinessAdminStoreView({ ...base, status: 'active' })).toBeNull();

    const list = parseListBusinessAdminStoresResponse({
      stores: [
        { ...base, status: 'Active' },
        { ...base, storeId: 'TB-STR-000003', storeName: 'Missing Status' },
        {
          ...base,
          storeId: 'TB-STR-000004',
          storeName: 'Unknown Status',
          status: 'Suspended',
        },
        {
          ...base,
          storeId: 'TB-STR-000005',
          storeName: 'Inactive Store',
          status: 'Inactive',
        },
      ],
      nextPageToken: null,
    });
    expect(list.stores.map((store) => store.storeId)).toEqual([
      'TB-STR-000001',
      'TB-STR-000005',
    ]);
    expect(list.stores.map((store) => store.status)).toEqual([
      'Active',
      'Inactive',
    ]);

    expect(() =>
      parseGetBusinessAdminStoreResponse({
        store: { ...base, status: 'Suspended' },
      })
    ).toThrow();
    expect(() =>
      parseGetBusinessAdminStoreResponse({ store: base })
    ).toThrow();
  });

  it('rejects list/get rows missing version', () => {
    expect(
      parseBusinessAdminStoreView({
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        status: 'Active',
      })
    ).toBeNull();
    const list = parseListBusinessAdminStoresResponse({
      stores: [
        {
          storeId: 'TB-STR-000001',
          storeName: 'Cairo Road',
          status: 'Active',
        },
      ],
      nextPageToken: null,
    });
    expect(list.stores).toEqual([]);
  });
});
