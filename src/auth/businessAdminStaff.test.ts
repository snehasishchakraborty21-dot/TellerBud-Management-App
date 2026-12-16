import { describe, expect, it } from 'vitest';
import {
  BA_AGENT_DEACTIVATE_EFFECT_COPY,
  businessAdminAgentStatusAction,
  canBusinessAdminAssignAgentBooth,
  canBusinessAdminEditAgentStaff,
  canBusinessAdminProvisionAgentAuth,
  canBusinessAdminResetAgentPasscode,
  formatBaStaffAssignment,
  isValidBaAgentFourDigitPasscode,
  mapBusinessAdminStaffError,
  parseAssignBusinessAdminStaffToBoothResponse,
  parseBusinessAdminStaffView,
  parseGetBusinessAdminStaffResponse,
  parseListBusinessAdminStaffResponse,
  parseProvisionBusinessAdminAgentAuthResponse,
  parseResetBusinessAdminAgentStaffPasscodeResponse,
  parseSetBusinessAdminAgentStaffStatusResponse,
  parseUpdateBusinessAdminAgentStaffResponse,
} from './businessAdminStaff';

const STAFF = {
  staffId: 'TB-AGT-000001',
  firstName: 'Synth',
  lastName: 'BoothAgent',
  role: 'agent',
  status: 'Active',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  storeName: 'Cairo Road',
  boothName: 'Booth A',
  assignmentVersion: 4,
  profileVersion: 2,
  createdAt: '2026-12-01T10:00:00.000Z',
  email: 'agent@example.com',
  phone: '+260977000000',
  passcodeSet: true,
  authProvisioned: false,
  authUid: 'uid-secret',
};

describe('businessAdminStaff parsers', () => {
  it('parses staff contact and profileVersion when returned; never keeps authUid/passcodeSet', () => {
    const parsed = parseBusinessAdminStaffView(STAFF);
    expect(parsed?.staffId).toBe('TB-AGT-000001');
    expect(parsed?.assignmentVersion).toBe(4);
    expect(parsed?.profileVersion).toBe(2);
    expect(parsed?.email).toBe('agent@example.com');
    expect(parsed?.phone).toBe('+260977000000');
    expect(formatBaStaffAssignment(parsed!)).toBe('Cairo Road · Booth A');
    expect(JSON.stringify(parsed)).not.toMatch(/uid-secret|passcodeSet/i);
  });

  it('does not invent assignmentVersion or profileVersion when omitted', () => {
    const { assignmentVersion: _a, profileVersion: _p, ...rest } = STAFF;
    const parsed = parseBusinessAdminStaffView(rest);
    expect(parsed?.assignmentVersion).toBeNull();
    expect(parsed?.profileVersion).toBeNull();
  });

  it('allows Assign Booth only for Active Agents', () => {
    expect(canBusinessAdminAssignAgentBooth(STAFF)).toBe(true);
    expect(
      canBusinessAdminAssignAgentBooth({
        ...STAFF,
        status: 'Inactive',
      })
    ).toBe(false);
    expect(
      canBusinessAdminAssignAgentBooth({
        ...STAFF,
        staffId: 'TB-BAD-000001',
        role: 'business_admin',
      })
    ).toBe(false);
  });

  it('offers Provision Agent Account only for Active unprovisioned Agents', () => {
    const parsed = parseBusinessAdminStaffView(STAFF)!;
    expect(canBusinessAdminProvisionAgentAuth(parsed)).toBe(true);
    expect(
      canBusinessAdminProvisionAgentAuth({
        ...parsed,
        authProvisioned: true,
      })
    ).toBe(false);
    expect(
      canBusinessAdminProvisionAgentAuth({
        ...parsed,
        status: 'Inactive',
      })
    ).toBe(false);
    expect(
      canBusinessAdminProvisionAgentAuth({
        ...parsed,
        staffId: 'TB-BAD-000001',
        role: 'business_admin',
      })
    ).toBe(false);
  });

  it('parses BA Agent Auth provision receipt without authUid', () => {
    const parsed = parseProvisionBusinessAdminAgentAuthResponse({
      staffId: 'TB-AGT-000001',
      publicAgentId: 'TB-AGT-000001',
      businessId: 'TB-BIZ-279101',
      storeId: null,
      boothId: null,
      authProvisioned: true,
      created: true,
      authUid: 'must-not-surface',
      staff: { ...STAFF, authProvisioned: true },
    });
    expect(parsed.publicAgentId).toBe('TB-AGT-000001');
    expect(parsed.created).toBe(true);
    expect(parsed.staff.authProvisioned).toBe(true);
    expect(JSON.stringify(parsed)).not.toMatch(/must-not-surface|authUid/i);
  });

  it('gates edit/status/passcode by Agent role and status', () => {
    expect(canBusinessAdminEditAgentStaff(STAFF)).toBe(true);
    expect(canBusinessAdminResetAgentPasscode(STAFF)).toBe(true);
    expect(businessAdminAgentStatusAction(STAFF)).toBe('deactivate');
    expect(
      businessAdminAgentStatusAction({ ...STAFF, status: 'Inactive' })
    ).toBe('activate');
    expect(
      businessAdminAgentStatusAction({ ...STAFF, status: 'Suspended' })
    ).toBeNull();
    expect(
      canBusinessAdminResetAgentPasscode({ ...STAFF, status: 'Inactive' })
    ).toBe(false);
    expect(
      canBusinessAdminEditAgentStaff({
        ...STAFF,
        staffId: 'TB-BAD-000001',
        role: 'business_admin',
      })
    ).toBe(false);
    expect(BA_AGENT_DEACTIVATE_EFFECT_COPY).toMatch(/does not cancel/i);
    expect(isValidBaAgentFourDigitPasscode('1234')).toBe(true);
    expect(isValidBaAgentFourDigitPasscode('12ab')).toBe(false);
  });

  it('parses update/status/passcode responses strictly', () => {
    expect(
      parseUpdateBusinessAdminAgentStaffResponse({
        staff: STAFF,
        created: true,
      }).created
    ).toBe(true);
    expect(
      parseUpdateBusinessAdminAgentStaffResponse({
        staff: STAFF,
        created: false,
      }).created
    ).toBe(false);
    expect(() =>
      parseUpdateBusinessAdminAgentStaffResponse({ staff: STAFF })
    ).toThrow();

    expect(
      parseSetBusinessAdminAgentStaffStatusResponse({
        staff: { ...STAFF, status: 'Inactive' },
        created: false,
      }).staff.status
    ).toBe('Inactive');

    expect(
      parseResetBusinessAdminAgentStaffPasscodeResponse({
        staffId: 'TB-AGT-000001',
        passcodeReset: true,
        profileVersion: 3,
      })
    ).toEqual({
      staffId: 'TB-AGT-000001',
      passcodeReset: true,
      profileVersion: 3,
    });
    expect(() =>
      parseResetBusinessAdminAgentStaffPasscodeResponse({
        staffId: 'TB-AGT-000001',
        passcodeReset: true,
      })
    ).toThrow();
    expect(() =>
      parseResetBusinessAdminAgentStaffPasscodeResponse({
        staffId: 'TB-AGT-000001',
        passcodeReset: false,
        profileVersion: 3,
      })
    ).toThrow();
  });

  it('parses BA assign response with placement names', () => {
    const parsed = parseAssignBusinessAdminStaffToBoothResponse({
      staff: STAFF,
      assignment: {
        assignmentId: 'asg-1',
        staffId: 'TB-AGT-000001',
        storeId: 'TB-STR-000002',
        boothId: 'TB-BTH-000003',
        storeName: 'New Store',
        boothName: 'Booth C',
        isActive: true,
        reason: null,
        effectiveFrom: '2026-12-08T10:00:00.000Z',
        assignmentVersion: 5,
      },
      counts: {
        previousStoreId: null,
        previousStoreAssignedStaffCount: null,
        previousBoothId: null,
        previousBoothAssignedStaffCount: null,
        storeId: 'TB-STR-000002',
        storeAssignedStaffCount: 1,
        boothId: 'TB-BTH-000003',
        boothAssignedStaffCount: 1,
      },
      created: true,
    });
    expect(parsed.staff.storeName).toBe('New Store');
    expect(parsed.staff.assignmentVersion).toBe(5);
    expect(parsed.created).toBe(true);
  });

  it('parses list/get envelopes', () => {
    const list = parseListBusinessAdminStaffResponse({
      staff: [STAFF],
      nextPageToken: 'tok',
    });
    expect(list.staff).toHaveLength(1);
    const get = parseGetBusinessAdminStaffResponse({ staff: STAFF });
    expect(get.staff.staffId).toBe('TB-AGT-000001');
  });

  it('maps not-found for foreign staff', () => {
    expect(
      mapBusinessAdminStaffError({
        code: 'functions/not-found',
        message: 'not found',
      }).kind
    ).toBe('not_found');
  });
});
