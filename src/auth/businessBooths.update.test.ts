import { describe, expect, it } from 'vitest';
import {
  boothMatchesIntendedUpdate,
  buildOwnerBoothUpdateChanges,
  isStaleBoothVersionError,
  mapBusinessBoothsError,
  ownerBoothUpdateChangesAreEmpty,
  parseBusinessBoothListItem,
  parseUpdateBusinessBoothResponse,
  readRequiredBoothVersion,
} from './businessBooths';

const baseBooth = {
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
  version: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('Owner booth update parsers and payloads', () => {
  it('parses authoritative version 0 from list/create items', () => {
    expect(parseBusinessBoothListItem(baseBooth).version).toBe(0);
    expect(
      parseBusinessBoothListItem({ ...baseBooth, version: 2 }).version
    ).toBe(2);
  });

  it('rejects missing or malformed version instead of inventing 0', () => {
    expect(() =>
      parseBusinessBoothListItem({ ...baseBooth, version: undefined })
    ).toThrow(/version/i);
    expect(() =>
      parseBusinessBoothListItem({ ...baseBooth, version: 1.5 })
    ).toThrow(/version/i);
    expect(() => readRequiredBoothVersion(undefined)).toThrow(/version/i);
  });

  it('merges top-level update version onto the booth row', () => {
    const parsed = parseUpdateBusinessBoothResponse({
      booth: { ...baseBooth, version: 2 },
      version: 3,
      created: false,
    });
    expect(parsed.version).toBe(3);
    expect(parsed.booth.version).toBe(3);
    expect(parsed.created).toBe(false);
  });

  it('builds boothName-only changes and detects no-op', () => {
    const loaded = parseBusinessBoothListItem(baseBooth);
    expect(
      buildOwnerBoothUpdateChanges({
        loaded,
        boothName: 'Window 2',
      })
    ).toEqual({ boothName: 'Window 2' });
    expect(
      ownerBoothUpdateChangesAreEmpty(
        buildOwnerBoothUpdateChanges({
          loaded,
          boothName: 'Window 1',
        })
      )
    ).toBe(true);
  });

  it('maps aborted stale_booth_version with details', () => {
    const mapped = mapBusinessBoothsError({
      code: 'functions/aborted',
      message: 'Booth changed since this request was prepared.',
      details: {
        reason: 'stale_booth_version',
        boothId: 'TB-BTH-000001',
        expectedVersion: 0,
        currentVersion: 2,
      },
    });
    expect(isStaleBoothVersionError(mapped)).toBe(true);
    expect(mapped.details?.currentVersion).toBe(2);
  });

  it('reconciles intended boothName against a reloaded booth', () => {
    const saved = parseBusinessBoothListItem({
      ...baseBooth,
      boothName: 'Renamed',
      version: 1,
    });
    expect(
      boothMatchesIntendedUpdate({
        saved,
        intended: { boothName: 'Renamed' },
      })
    ).toBe(true);
    expect(
      boothMatchesIntendedUpdate({
        saved,
        intended: { boothName: 'Other' },
      })
    ).toBe(false);
  });
});
