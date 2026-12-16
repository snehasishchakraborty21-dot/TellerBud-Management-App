import { describe, expect, it } from 'vitest';
import {
  OWNER_BUSINESS_ADMIN_DEACTIVATE_EFFECT_COPY,
  OWNER_BUSINESS_ADMIN_PASSCODE_RESET_EFFECT_COPY,
  canOwnerEditAgentStaff,
  canOwnerEditBusinessAdminStaff,
  canOwnerResetAgentPasscode,
  canOwnerResetBusinessAdminPasscode,
  isValidOwnerAgentFourDigitPasscode,
  isValidOwnerBusinessAdminPasscode,
  ownerAgentStatusAction,
  ownerBusinessAdminStatusAction,
  validateStaffPasscodeForRole,
} from './businessStaff';

describe('Owner Agent vs Business Admin staff control isolation', () => {
  const agent = {
    role: 'agent',
    status: 'Active',
    id: 'TB-AGT-000201',
  };
  const ba = {
    role: 'business_admin',
    status: 'Active',
    id: 'TB-BAD-000101',
  };

  it('shows edit/status/passcode gates by role and TB id pattern', () => {
    expect(canOwnerEditAgentStaff(agent)).toBe(true);
    expect(canOwnerEditBusinessAdminStaff(agent)).toBe(false);
    expect(canOwnerEditAgentStaff(ba)).toBe(false);
    expect(canOwnerEditBusinessAdminStaff(ba)).toBe(true);

    expect(canOwnerResetAgentPasscode(agent)).toBe(true);
    expect(canOwnerResetBusinessAdminPasscode(agent)).toBe(false);
    expect(canOwnerResetAgentPasscode(ba)).toBe(false);
    expect(canOwnerResetBusinessAdminPasscode(ba)).toBe(true);

    expect(ownerAgentStatusAction(agent)).toBe('deactivate');
    expect(ownerBusinessAdminStatusAction(agent)).toBeNull();
    expect(ownerAgentStatusAction(ba)).toBeNull();
    expect(ownerBusinessAdminStatusAction(ba)).toBe('deactivate');
  });

  it('rejects mismatched role/id pairs', () => {
    expect(
      canOwnerEditBusinessAdminStaff({
        role: 'business_admin',
        id: 'TB-AGT-000201',
      })
    ).toBe(false);
    expect(
      canOwnerEditAgentStaff({ role: 'agent', id: 'TB-BAD-000101' })
    ).toBe(false);
  });

  it('validates 4-digit Agent vs 5–12-digit BA passcodes separately', () => {
    expect(isValidOwnerAgentFourDigitPasscode('1234')).toBe(true);
    expect(isValidOwnerAgentFourDigitPasscode('12345')).toBe(false);
    expect(isValidOwnerBusinessAdminPasscode('1234')).toBe(false);
    expect(isValidOwnerBusinessAdminPasscode('12345')).toBe(true);
    expect(isValidOwnerBusinessAdminPasscode('123456789012')).toBe(true);
    expect(isValidOwnerBusinessAdminPasscode('1234567890123')).toBe(false);

    expect(validateStaffPasscodeForRole('agent', '1234')).toBeNull();
    expect(validateStaffPasscodeForRole('agent', '12345')).toMatch(/4 digits/i);
    expect(validateStaffPasscodeForRole('business_admin', '1234')).toMatch(
      /5–12|5-12/i
    );
    expect(validateStaffPasscodeForRole('business_admin', '12345')).toBeNull();
  });

  it('documents BA deactivation and passcode session effects', () => {
    expect(OWNER_BUSINESS_ADMIN_DEACTIVATE_EFFECT_COPY).toMatch(
      /blocks Business Admin sign-in/i
    );
    expect(OWNER_BUSINESS_ADMIN_DEACTIVATE_EFFECT_COPY).toMatch(
      /current Business Admin sessions/i
    );
    expect(OWNER_BUSINESS_ADMIN_PASSCODE_RESET_EFFECT_COPY).toMatch(
      /sessions are revoked/i
    );
    expect(OWNER_BUSINESS_ADMIN_PASSCODE_RESET_EFFECT_COPY).toMatch(
      /sign in with the new passcode/i
    );
  });
});
