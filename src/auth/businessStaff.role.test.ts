import { describe, expect, it } from 'vitest';
import {
  parseCreateBusinessStaffResponse,
  parseListBusinessStaffResponse,
  parseMutateStaffAssignmentResponse,
  parseProvisionBusinessAdminAuthResponse,
  parseProvisionBusinessAgentAuthResponse,
  parseUpdateBusinessAdminStaffResponse,
  parseUpdateBusinessAgentStaffResponse,
} from './businessStaff';

const agent = {
  staffId: 'TB-AGT-000301',
  firstName: 'Amina',
  lastName: 'Banda',
  username: 'amina.banda',
  email: 'amina@example.com',
  phone: null,
  role: 'agent',
  status: 'Active',
  storeId: 'TB-STR-000001',
  boothId: 'TB-BTH-000001',
  assignmentVersion: 2,
  profileVersion: 1,
  passcodeSet: true,
  authProvisioned: true,
  createdAt: '2026-12-16T00:00:00.000Z',
};

const admin = {
  ...agent,
  staffId: 'TB-BAD-000301',
  username: 'chanda.mwila',
  email: 'chanda@example.com',
  role: 'business_admin',
  storeId: 'TB-STR-000009',
  boothId: 'TB-BTH-000009',
};

describe('parseBusinessStaffListItem role', () => {
  it('keeps exact agent and business admin roles and their placement fields', () => {
    const parsed = parseListBusinessStaffResponse({
      staff: [agent, admin],
      nextPageToken: null,
    });
    expect(parsed.staff.map((row) => row.role)).toEqual([
      'agent',
      'business_admin',
    ]);
    expect(parsed.staff[0].storeId).toBe('TB-STR-000001');
    expect(parsed.staff[0].boothId).toBe('TB-BTH-000001');
    expect(parsed.staff[1].role).toBe('business_admin');
  });

  it('rejects a missing role for list, create, assignment, provision, and profile updates', () => {
    const missing = { ...agent, role: undefined };
    const unknown = { ...agent, role: 'supervisor' };
    const cases = [
      () =>
        parseListBusinessStaffResponse({
          staff: [agent, missing],
          nextPageToken: null,
        }),
      () => parseCreateBusinessStaffResponse({ staff: missing }),
      () =>
        parseMutateStaffAssignmentResponse({
          staff: unknown,
          assignment: {
            staffId: agent.staffId,
            assignmentVersion: 1,
          },
          counts: {},
          created: true,
        }),
      () =>
        parseProvisionBusinessAgentAuthResponse({
          staffId: agent.staffId,
          authUid: 'not-for-display',
          publicAgentId: agent.staffId,
          businessId: 'TB-BIZ-000001',
          authProvisioned: true,
          created: true,
          staff: missing,
        }),
      () =>
        parseProvisionBusinessAdminAuthResponse({
          staffId: admin.staffId,
          authUid: 'not-for-display',
          publicBusinessAdminId: admin.staffId,
          businessId: 'TB-BIZ-000001',
          authProvisioned: true,
          created: true,
          staff: { ...admin, role: '' },
        }),
      () =>
        parseUpdateBusinessAgentStaffResponse({
          staff: unknown,
          created: true,
        }),
      () =>
        parseUpdateBusinessAdminStaffResponse({
          staff: { ...admin, role: 'agent-admin' },
          created: false,
        }),
    ];

    for (const read of cases) {
      let thrown: unknown;
      try {
        read();
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toMatchObject({
        message: expect.stringMatching(/missing or unknown role/),
      });
    }
  });
});
