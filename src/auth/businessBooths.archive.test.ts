import { describe, expect, it } from 'vitest';
import {
  boothIsArchivedStatus,
  canOwnerArchiveBooth,
  describeBoothArchiveBlocker,
  mapBusinessBoothsError,
  parseArchiveBusinessBoothResponse,
} from './businessBooths';

const booth = {
  boothId: 'TB-BTH-000001',
  storeId: 'TB-STR-000001',
  storeName: 'Cairo Road',
  boothName: 'Window 1',
  boothNumber: '01',
  status: 'Archived',
  assignedStaffNames: [],
  assignedStaffIds: [],
  assignedDeviceNames: [],
  assignedDeviceIds: [],
  version: 1,
  createdAt: null,
};

describe('Owner booth archive parsers', () => {
  it('parses archive receipt with version and Archived status', () => {
    const parsed = parseArchiveBusinessBoothResponse({
      booth: { ...booth, version: 0 },
      version: 1,
      status: 'Archived',
      created: true,
    });
    expect(parsed.status).toBe('Archived');
    expect(parsed.version).toBe(1);
    expect(parsed.booth.status).toBe('Archived');
  });

  it('only Active booths may show archive in the UI helper', () => {
    expect(canOwnerArchiveBooth({ status: 'Active' })).toBe(true);
    expect(canOwnerArchiveBooth({ status: 'Inactive' })).toBe(false);
    expect(canOwnerArchiveBooth({ status: 'Archived' })).toBe(false);
    expect(boothIsArchivedStatus({ status: 'Archived' })).toBe(true);
  });

  it('maps booth archive blockers with review routes', () => {
    const staff = describeBoothArchiveBlocker(
      mapBusinessBoothsError({
        code: 'functions/failed-precondition',
        message: 'Cannot archive a Booth that still has assigned staff.',
        details: {
          reason: 'booth_has_assigned_staff',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
        },
      })
    );
    expect(staff?.reviewPath).toBe('/business-owner/organization/users');

    const devices = describeBoothArchiveBlocker(
      mapBusinessBoothsError({
        code: 'functions/failed-precondition',
        message: 'Cannot archive a Booth that still has active devices.',
        details: {
          reason: 'booth_has_active_devices',
          storeId: 'TB-STR-000001',
          boothId: 'TB-BTH-000001',
        },
      })
    );
    expect(devices?.reviewPath).toBe('/business-owner/organization/devices');
  });
});
