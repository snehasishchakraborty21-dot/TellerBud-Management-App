import { describe, expect, it } from 'vitest';
import {
  parseAdminDeviceMaintenanceRecord,
  parseListGlobalDeviceMaintenanceRecordsResponse,
} from './globalDevices';

const record = {
  maintenanceRecordId: 'TB-MNT-000010',
  deviceId: 'TB-DEV-000021',
  deviceName: 'TEST History Terminal',
  previousStatus: 'Available',
  maintenanceStatus: 'In Progress',
  reason: 'Hardware Fault',
  notes: 'Screen fault',
  startDate: '2026-12-05T00:00:00.000Z',
  expectedReturnDate: '2026-12-20',
  completionDate: null,
  resolutionNotes: null,
  resultingStatus: null,
  returnOption: null,
  previousAllocation: {
    businessId: 'TB-BIZ-000001',
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    staffId: null,
    staffName: null,
    activeDeviceAssignmentId: null,
    previousStatus: 'Available',
    performedByAdminId: 'should-not-map',
  },
  resultingAllocation: null,
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: null,
  performedByAdminId: 'admin-secret',
  completedByAdminId: 'admin-secret',
};

describe('global device maintenance history parser', () => {
  it('maps only allowlisted fields and keeps nullable completion fields', () => {
    const parsed = parseAdminDeviceMaintenanceRecord(record, 'TB-DEV-000021');
    expect(parsed).toEqual({
      maintenanceRecordId: 'TB-MNT-000010',
      deviceId: 'TB-DEV-000021',
      deviceName: 'TEST History Terminal',
      previousStatus: 'Available',
      maintenanceStatus: 'In Progress',
      reason: 'Hardware Fault',
      notes: 'Screen fault',
      startDate: '2026-12-05T00:00:00.000Z',
      expectedReturnDate: '2026-12-20',
      completionDate: null,
      resolutionNotes: null,
      resultingStatus: null,
      returnOption: null,
      previousAllocation: {
        businessId: 'TB-BIZ-000001',
        storeId: null,
        storeName: null,
        boothId: null,
        boothName: null,
        staffId: null,
        staffName: null,
        activeDeviceAssignmentId: null,
        previousStatus: 'Available',
      },
      resultingAllocation: null,
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: null,
    });
    expect(parsed).not.toHaveProperty('performedByAdminId');
    expect(parsed.previousAllocation).not.toHaveProperty('performedByAdminId');
  });

  it('accepts an empty history and preserves an opaque page token', () => {
    const empty = parseListGlobalDeviceMaintenanceRecordsResponse({
      records: [],
      nextPageToken: null,
    });
    expect(empty.records).toEqual([]);
    expect(empty.nextPageToken).toBeNull();

    const token = 'eyJzIjoxNzY1MDY4ODAwMDAwLCJpIjoiVEItTU5ULTAwMDAyMyIsImQiOiJUQi1ERVYtMDAwMDIxIn0';
    const page = parseListGlobalDeviceMaintenanceRecordsResponse(
      {
        records: [record],
        nextPageToken: token,
      },
      'TB-DEV-000021'
    );
    expect(page.nextPageToken).toBe(token);
    expect(page.records).toHaveLength(1);
  });

  it('rejects malformed history instead of returning partial records', () => {
    expect(() =>
      parseListGlobalDeviceMaintenanceRecordsResponse({ records: null })
    ).toThrow();
    expect(() =>
      parseListGlobalDeviceMaintenanceRecordsResponse({
        records: [{ ...record, maintenanceRecordId: 'bad-record' }],
      })
    ).toThrow();
    expect(() =>
      parseListGlobalDeviceMaintenanceRecordsResponse({
        records: [{ ...record, completionDate: 12 }],
      })
    ).toThrow();
    expect(() =>
      parseListGlobalDeviceMaintenanceRecordsResponse(
        { records: [record], nextPageToken: 4 },
        'TB-DEV-000021'
      )
    ).toThrow();
    expect(() =>
      parseAdminDeviceMaintenanceRecord(record, 'TB-DEV-000099')
    ).toThrow();
  });
});
