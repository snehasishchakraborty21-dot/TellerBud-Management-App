import { describe, expect, it } from 'vitest';
import {
  baDeviceAssignmentMatchesTarget,
  canBusinessAdminAssignDevice,
  canBusinessAdminReassignOrUnmapDevice,
  formatBaDeviceAssignment,
  formatBaDevicePlacement,
  formatBaDevicePublicActorLabel,
  isBaStaleDeviceAssignmentError,
  isEligibleBaDeviceAssignAgent,
  parseAssignBusinessAdminDeviceToAgentResponse,
  parseBusinessAdminDeviceView,
  parseGetBusinessAdminDeviceResponse,
  parseListBusinessAdminDevicesResponse,
  parseUnmapBusinessAdminDeviceResponse,
} from './businessAdminDevices';
import { BA_DEVICE_LIST_STATUSES } from '../types/businessAdminDevices';

function sampleDevice(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    deviceId: 'TB-DEV-000001',
    deviceName: 'Cairo POS 1',
    deviceModel: 'Sunmi P2',
    deviceType: 'POS Terminal',
    imei1: '860000000000001',
    serialNumber: 'SN-000001',
    status: 'Available',
    assignedStaffId: null,
    assignedStaffName: null,
    activeDeviceAssignmentId: null,
    storeId: null,
    storeName: null,
    boothId: null,
    boothName: null,
    registeredAt: '2026-08-14T10:00:00.000Z',
    updatedAt: '2026-08-14T11:00:00.000Z',
    privateSecret: 'secret',
    ...overrides,
  };
}

describe('parseBusinessAdminDeviceView', () => {
  it('parses all five supported statuses and omits Decommissioned', () => {
    expect(BA_DEVICE_LIST_STATUSES).toHaveLength(5);
    expect(BA_DEVICE_LIST_STATUSES).not.toContain('Decommissioned');
    for (const status of BA_DEVICE_LIST_STATUSES) {
      const row = parseBusinessAdminDeviceView(
        sampleDevice({
          status,
          deviceId: `TB-DEV-00000${BA_DEVICE_LIST_STATUSES.indexOf(status) + 1}`,
        })
      );
      expect(row).not.toBeNull();
      expect(row!.status).toBe(status);
    }
    expect(
      parseBusinessAdminDeviceView(
        sampleDevice({ status: 'Decommissioned' })
      )
    ).toBeNull();
  });

  it('shows unassigned vs verified placement vs placement unavailable', () => {
    const unassigned = parseBusinessAdminDeviceView(sampleDevice());
    expect(formatBaDeviceAssignment(unassigned!)).toBe('Unassigned');
    expect(formatBaDevicePlacement(unassigned!)).toBe('Unassigned');

    const verified = parseBusinessAdminDeviceView(
      sampleDevice({
        status: 'Assigned',
        assignedStaffId: 'TB-AGT-000001',
        assignedStaffName: 'Synth BoothAgent',
        activeDeviceAssignmentId: 'TB-DAS-000001',
        placementVerified: true,
        storeId: 'TB-STR-000001',
        storeName: 'Cairo Road',
        boothId: 'TB-BTH-000001',
        boothName: 'Counter 1',
      })
    );
    expect(formatBaDeviceAssignment(verified!)).toBe('Synth BoothAgent');
    expect(formatBaDevicePlacement(verified!)).toBe('Counter 1 · Cairo Road');
    expect(verified!.placementVerified).toBe(true);

    const unverified = parseBusinessAdminDeviceView(
      sampleDevice({
        status: 'Assigned',
        assignedStaffId: 'TB-AGT-000002',
        assignedStaffName: null,
        placementVerified: false,
        storeId: 'TB-STR-STALE',
        storeName: 'Stale Store Name',
        boothId: 'TB-BTH-STALE',
        boothName: 'Stale Booth',
      })
    );
    expect(unverified!.placementVerified).toBe(false);
    expect(unverified!.placement).toBeNull();
    expect(formatBaDeviceAssignment(unverified!)).toBe('TB-AGT-000002');
    expect(formatBaDevicePlacement(unverified!)).toBe('Placement unavailable');
    expect(JSON.stringify(unverified)).not.toMatch(/Stale Store|Stale Booth/i);
  });

  it('skips unmappable rows in list; get rejects decommissioned/foreign', () => {
    const list = parseListBusinessAdminDevicesResponse({
      devices: [
        sampleDevice({ deviceId: 'TB-DEV-000010' }),
        sampleDevice({ deviceId: 'BAD-ID' }),
        sampleDevice({ status: 'Decommissioned', deviceId: 'TB-DEV-000099' }),
      ],
      nextPageToken: 'tok',
    });
    expect(list.devices).toHaveLength(1);
    expect(list.nextPageToken).toBe('tok');

    expect(() =>
      parseGetBusinessAdminDeviceResponse({
        device: sampleDevice({ status: 'Decommissioned' }),
      })
    ).toThrow();
    expect(() =>
      parseGetBusinessAdminDeviceResponse({ device: null })
    ).toThrow();
  });

  it('gates assign/reassign/unmap and parses mutation responses', () => {
    const available = parseBusinessAdminDeviceView(sampleDevice())!;
    const assigned = parseBusinessAdminDeviceView(
      sampleDevice({
        status: 'Assigned',
        assignedStaffId: 'TB-AGT-000001',
        assignedStaffName: 'Synth',
        activeDeviceAssignmentId: 'TB-DAS-000001',
        placementVerified: true,
        storeId: 'TB-STR-000001',
        storeName: 'Cairo',
        boothId: 'TB-BTH-000001',
        boothName: 'A',
      })
    )!;
    expect(canBusinessAdminAssignDevice(available)).toBe(true);
    expect(canBusinessAdminAssignDevice(assigned)).toBe(false);
    expect(canBusinessAdminReassignOrUnmapDevice(assigned)).toBe(true);
    expect(canBusinessAdminReassignOrUnmapDevice(available)).toBe(false);

    expect(
      isEligibleBaDeviceAssignAgent({
        role: 'agent',
        status: 'Active',
        staffId: 'TB-AGT-000001',
        storeId: 'TB-STR-000001',
        boothId: 'TB-BTH-000001',
      })
    ).toBe(true);
    expect(
      isEligibleBaDeviceAssignAgent({
        role: 'agent',
        status: 'Active',
        staffId: 'TB-AGT-000001',
        storeId: null,
        boothId: null,
      })
    ).toBe(false);

    expect(
      formatBaDevicePublicActorLabel({
        publicActorId: 'TB-BAD-000001',
        displayName: 'Business Owner',
        legacyByOwnerIdField: 'owner-legacy',
      })
    ).toBe('TB-BAD-000001');
    expect(
      formatBaDevicePublicActorLabel({
        publicActorId: null,
        displayName: null,
        legacyByOwnerIdField: 'TB-BAD-000009',
      })
    ).toBe('TB-BAD-000009');

    const assignment = {
      assignmentId: 'TB-DAS-000001',
      deviceId: 'TB-DEV-000001',
      businessId: 'biz-1',
      staffId: 'TB-AGT-000001',
      staffName: 'Synth',
      storeId: 'TB-STR-000001',
      storeName: 'Cairo',
      boothId: 'TB-BTH-000001',
      boothName: 'A',
      isActive: true,
      reason: null,
      effectiveFrom: '2026-08-14T12:00:00.000Z',
      effectiveTo: null,
    };
    expect(
      parseAssignBusinessAdminDeviceToAgentResponse({
        device: sampleDevice({
          status: 'Assigned',
          assignedStaffId: 'TB-AGT-000001',
          assignedStaffName: 'Synth',
          activeDeviceAssignmentId: 'TB-DAS-000001',
          placementVerified: true,
          storeId: 'TB-STR-000001',
          storeName: 'Cairo',
          boothId: 'TB-BTH-000001',
          boothName: 'A',
        }),
        assignment,
        created: true,
      }).created
    ).toBe(true);
    expect(() =>
      parseAssignBusinessAdminDeviceToAgentResponse({
        device: sampleDevice({ status: 'Assigned' }),
        assignment,
      })
    ).toThrow();

    expect(
      parseUnmapBusinessAdminDeviceResponse({
        device: sampleDevice({ status: 'Unmapped' }),
        closedAssignment: { ...assignment, isActive: false },
        created: false,
      }).created
    ).toBe(false);

    expect(
      isBaStaleDeviceAssignmentError({
        kind: 'aborted',
        message: 'changed',
        details: { reason: 'stale_device_assignment' },
      })
    ).toBe(true);

    expect(
      baDeviceAssignmentMatchesTarget(
        parseBusinessAdminDeviceView(
          sampleDevice({
            status: 'Unmapped',
            assignedStaffId: null,
            activeDeviceAssignmentId: null,
          })
        )!,
        { staffId: null, assigned: false }
      )
    ).toBe(true);
  });
});
