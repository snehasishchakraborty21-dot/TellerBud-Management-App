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

const openRecord = {
  maintenanceRecordId: 'TB-MNT-000023',
  deviceId: 'TB-DEV-000021',
  deviceName: 'TEST History Terminal',
  previousStatus: 'Available',
  maintenanceStatus: 'In Progress',
  reason: 'Hardware Fault',
  notes: 'Screen fault',
  startDate: '2026-12-07T00:00:00.000Z',
  expectedReturnDate: null,
  completionDate: null,
  resolutionNotes: null,
  resultingStatus: null,
  returnOption: null,
  previousAllocation: null,
  resultingAllocation: null,
  createdAt: '2026-12-07T00:00:00.000Z',
  updatedAt: null,
};

describe('listGlobalDeviceMaintenanceRecords client', () => {
  beforeEach(() => {
    callableMock.mockReset();
    httpsCallableMock.mockClear();
    currentUserRef.current = { uid: 'sa-uid' };
  });

  it('requests deviceId and sends an equal-timestamp page token unchanged', async () => {
    const equalTimestampToken =
      'eyJzIjoxNzY1MDY4ODAwMDAwLCJpIjoiVEItTU5ULTAwMDAyMyIsImQiOiJUQi1ERVYtMDAwMDIxIn0';
    callableMock
      .mockResolvedValueOnce({
        data: {
          records: [
            {
              ...openRecord,
              maintenanceRecordId: 'TB-MNT-000024',
              startDate: '2026-12-07T00:00:05.000Z',
            },
            openRecord,
          ],
          nextPageToken: equalTimestampToken,
        },
      })
      .mockResolvedValueOnce({
        data: {
          records: [
            { ...openRecord, maintenanceRecordId: 'TB-MNT-000022' },
            { ...openRecord, maintenanceRecordId: 'TB-MNT-000021' },
          ],
          nextPageToken: null,
        },
      });

    const { listAllGlobalDeviceMaintenanceRecords } = await import(
      './globalDevicesService'
    );
    const records = await listAllGlobalDeviceMaintenanceRecords(
      'TB-DEV-000021',
      2
    );

    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'listGlobalDeviceMaintenanceRecords'
    );
    expect(callableMock.mock.calls[0][0]).toEqual({
      deviceId: 'TB-DEV-000021',
      pageSize: 2,
    });
    expect(callableMock.mock.calls[1][0]).toEqual({
      deviceId: 'TB-DEV-000021',
      pageSize: 2,
      pageToken: equalTimestampToken,
    });
    expect(records.map((row) => row.maintenanceRecordId)).toEqual([
      'TB-MNT-000024',
      'TB-MNT-000023',
      'TB-MNT-000022',
      'TB-MNT-000021',
    ]);
    expect(records[1].completionDate).toBeNull();
    expect(records[1].resolutionNotes).toBeNull();
  });

  it('returns an empty history without inventing records', async () => {
    callableMock.mockResolvedValueOnce({
      data: { records: [], nextPageToken: null },
    });
    const { listGlobalDeviceMaintenanceRecordsPage } = await import(
      './globalDevicesService'
    );
    const result = await listGlobalDeviceMaintenanceRecordsPage({
      deviceId: 'TB-DEV-000021',
    });
    expect(callableMock).toHaveBeenCalledWith({ deviceId: 'TB-DEV-000021' });
    expect(result).toEqual({ records: [], nextPageToken: null });
  });

  it('maps not-found and rejects a malformed response', async () => {
    callableMock.mockRejectedValueOnce({
      code: 'functions/not-found',
      message: 'Device was not found.',
    });
    const { listGlobalDeviceMaintenanceRecordsPage } = await import(
      './globalDevicesService'
    );
    await expect(
      listGlobalDeviceMaintenanceRecordsPage({ deviceId: 'TB-DEV-009999' })
    ).rejects.toMatchObject({
      kind: 'not_found',
      message: 'Device was not found.',
    });

    callableMock.mockResolvedValueOnce({
      data: { records: [{ maintenanceRecordId: 'nope' }], nextPageToken: null },
    });
    await expect(
      listGlobalDeviceMaintenanceRecordsPage({ deviceId: 'TB-DEV-000021' })
    ).rejects.toMatchObject({ kind: 'service_unavailable' });
  });

  it('discards history when the Super Admin session changes', async () => {
    callableMock.mockImplementationOnce(async () => {
      currentUserRef.current = { uid: 'other-uid' };
      return {
        data: { records: [openRecord], nextPageToken: null },
      };
    });
    const { listGlobalDeviceMaintenanceRecordsPage } = await import(
      './globalDevicesService'
    );
    await expect(
      listGlobalDeviceMaintenanceRecordsPage({ deviceId: 'TB-DEV-000021' })
    ).rejects.toMatchObject({
      code: 'session-changed',
    });
  });

  it('does not return earlier pages after a later page fails', async () => {
    callableMock
      .mockResolvedValueOnce({
        data: {
          records: [openRecord],
          nextPageToken: 'equal-start-token',
        },
      })
      .mockRejectedValueOnce({
        code: 'functions/unavailable',
        message: 'history unavailable',
      });
    const { listAllGlobalDeviceMaintenanceRecords } = await import(
      './globalDevicesService'
    );
    await expect(
      listAllGlobalDeviceMaintenanceRecords('TB-DEV-000021', 1)
    ).rejects.toMatchObject({ kind: 'service_unavailable' });
  });
});
