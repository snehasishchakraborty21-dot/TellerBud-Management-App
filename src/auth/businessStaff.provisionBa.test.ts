import { describe, expect, it } from 'vitest';
import {
  mapProvisionBusinessAdminAuthError,
  parseProvisionBusinessAdminAuthResponse,
} from './businessStaff';

const staffRow = {
  staffId: 'TB-BAD-000101',
  firstName: 'Mwape',
  lastName: 'Banda',
  username: 'mwape.banda',
  email: 'mwape@example.com',
  phone: null,
  role: 'business_admin',
  status: 'Active',
  storeId: null,
  boothId: null,
  assignmentVersion: 1,
  profileVersion: 0,
  passcodeSet: true,
  authProvisioned: true,
  createdAt: '2026-03-01T00:00:00.000Z',
};

describe('parseProvisionBusinessAdminAuthResponse', () => {
  it('returns publicBusinessAdminId and created state without requiring UI authUid use', () => {
    const parsed = parseProvisionBusinessAdminAuthResponse({
      staffId: 'TB-BAD-000101',
      authUid: 'internal-uid-must-not-surface',
      publicBusinessAdminId: 'TB-BAD-000101',
      businessId: 'TB-BIZ-009901',
      authProvisioned: true,
      created: true,
      staff: staffRow,
    });

    expect(parsed.publicBusinessAdminId).toBe('TB-BAD-000101');
    expect(parsed.created).toBe(true);
    expect(parsed.staff.authProvisioned).toBe(true);
    expect(parsed.authUid).toBe('internal-uid-must-not-surface');
  });

  it('treats created:false as a successful idempotent retry receipt', () => {
    const parsed = parseProvisionBusinessAdminAuthResponse({
      staffId: 'TB-BAD-000101',
      authUid: 'internal-uid',
      publicBusinessAdminId: 'TB-BAD-000101',
      businessId: 'TB-BIZ-009901',
      authProvisioned: true,
      created: false,
      staff: staffRow,
    });
    expect(parsed.created).toBe(false);
  });
});

describe('mapProvisionBusinessAdminAuthError', () => {
  it('clarifies passcode and Active-status preconditions', () => {
    expect(
      mapProvisionBusinessAdminAuthError({
        kind: 'failed_precondition',
        message: 'passcode is required',
      })
    ).toMatchObject({ kind: 'failed_precondition' });
    expect(
      mapProvisionBusinessAdminAuthError({
        kind: 'failed_precondition',
        message: 'staff status must be Active',
      })
    ).toMatchObject({ kind: 'failed_precondition' });
  });
});
