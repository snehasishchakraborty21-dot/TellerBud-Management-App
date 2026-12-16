import { describe, expect, it } from 'vitest';
import {
  formatBaBoothDeviceCount,
  parseBusinessAdminBoothView,
  parseGetBusinessAdminBoothResponse,
  parseListBusinessAdminBoothsResponse,
} from './businessAdminBooths';

describe('businessAdminBooths parsers', () => {
  it('keeps device placement null when omitted and reads version 0', () => {
    const booth = parseBusinessAdminBoothView({
      boothId: 'TB-BTH-000001',
      storeId: 'TB-STR-000001',
      boothName: 'Booth A',
      status: 'Active',
      version: 0,
    });
    expect(booth?.assignedDeviceIds).toBeNull();
    expect(booth?.version).toBe(0);
    expect(formatBaBoothDeviceCount(booth!)).toBe('—');
  });

  it('parses get envelope with device ids and version when returned', () => {
    const get = parseGetBusinessAdminBoothResponse({
      booth: {
        boothId: 'TB-BTH-000001',
        storeId: 'TB-STR-000001',
        boothName: 'Booth A',
        status: 'Active',
        assignedDeviceIds: ['TB-DEV-1', 'TB-DEV-2'],
        assignedDeviceNames: ['Tablet 1', 'Tablet 2'],
        version: 2,
      },
    });
    expect(formatBaBoothDeviceCount(get.booth)).toBe('2');
    expect(get.booth.version).toBe(2);
  });

  it('keeps Active, Inactive, and Archived booth status exactly as returned', () => {
    for (const status of ['Active', 'Inactive', 'Archived'] as const) {
      const booth = parseBusinessAdminBoothView({
        boothId: 'TB-BTH-000002',
        storeId: 'TB-STR-000001',
        boothName: 'Archived Booth',
        status,
        version: 1,
      });
      expect(booth?.status).toBe(status);
    }
  });

  it('rejects missing and unknown booth status instead of displaying Active', () => {
    const base = {
      boothId: 'TB-BTH-000001',
      storeId: 'TB-STR-000001',
      boothName: 'Booth A',
      version: 1,
    };
    expect(parseBusinessAdminBoothView(base)).toBeNull();
    expect(parseBusinessAdminBoothView({ ...base, status: '' })).toBeNull();
    expect(parseBusinessAdminBoothView({ ...base, status: 'Suspended' })).toBeNull();
    expect(parseBusinessAdminBoothView({ ...base, status: 'Unknown' })).toBeNull();

    const list = parseListBusinessAdminBoothsResponse({
      booths: [
        { ...base, status: 'Active' },
        {
          ...base,
          boothId: 'TB-BTH-000003',
          boothName: 'Missing Status',
        },
        {
          ...base,
          boothId: 'TB-BTH-000004',
          boothName: 'Unknown Status',
          status: 'Suspended',
        },
        {
          ...base,
          boothId: 'TB-BTH-000005',
          boothName: 'Inactive Booth',
          status: 'Inactive',
        },
      ],
      nextPageToken: null,
    });
    expect(list.booths.map((booth) => booth.boothId)).toEqual([
      'TB-BTH-000001',
      'TB-BTH-000005',
    ]);
    expect(list.booths.map((booth) => booth.status)).toEqual([
      'Active',
      'Inactive',
    ]);

    expect(() =>
      parseGetBusinessAdminBoothResponse({
        booth: { ...base, status: 'Unknown' },
      })
    ).toThrow();
  });

  it('rejects rows missing version', () => {
    expect(
      parseBusinessAdminBoothView({
        boothId: 'TB-BTH-000001',
        storeId: 'TB-STR-000001',
        boothName: 'Booth A',
        status: 'Active',
      })
    ).toBeNull();
  });
});
