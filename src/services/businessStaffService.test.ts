import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'owner-auth-1' }));

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({
    get currentUser() {
      return mockCurrentUser();
    },
  }),
}));

import {
  BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE,
  BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE,
  MAX_BUSINESS_STAFF_ASSIGNMENT_PAGES,
  MAX_BUSINESS_STAFF_PAGE_SIZE,
} from '../types/businessStaff';
import {
  createBusinessStaff,
  listBusinessStaffAssignmentDirectory,
} from './businessStaffService';

function staffResponse(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      staff: {
        staffId: 'TB-BAD-000201',
        firstName: 'Chanda',
        lastName: 'Mwila',
        username: 'chanda.mwila',
        email: 'chanda@example.com',
        phone: null,
        role: 'business_admin',
        status: 'Active',
        storeId: null,
        boothId: null,
        assignmentVersion: 0,
        profileVersion: 1,
        passcodeSet: true,
        authProvisioned: false,
        createdAt: '2026-12-15T00:00:00.000Z',
        ...overrides,
      },
    },
  };
}

describe('createBusinessStaff phone and placement', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'owner-auth-1' });
  });

  it('rejects Business Admin create when phone is blank', async () => {
    await expect(
      createBusinessStaff({
        firstName: 'Chanda',
        lastName: 'Mwila',
        email: 'chanda@example.com',
        role: 'business_admin',
        passcode: '012345',
        phone: '',
      })
    ).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: expect.stringMatching(/required/i),
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('rejects Business Admin create when phone is invalid', async () => {
    await expect(
      createBusinessStaff({
        firstName: 'Chanda',
        lastName: 'Mwila',
        email: 'chanda@example.com',
        role: 'business_admin',
        passcode: '012345',
        phone: 'not-a-zambia-number',
      })
    ).rejects.toMatchObject({
      kind: 'invalid_argument',
      message: expect.stringMatching(/valid Zambia/i),
    });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('sends normalized phone for Business Admin and omits placement fields', async () => {
    mockCallable.mockResolvedValue(staffResponse());

    await createBusinessStaff({
      firstName: 'Chanda',
      lastName: 'Mwila',
      email: 'chanda@example.com',
      role: 'business_admin',
      passcode: '012345',
      phone: '0971000001',
    });

    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'createBusinessStaff'
    );
    const sent = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.role).toBe('business_admin');
    expect(sent.phone).toBe('+260971000001');
    expect(sent).not.toHaveProperty('storeId');
    expect(sent).not.toHaveProperty('boothId');
    expect(sent).not.toHaveProperty('expectedAssignmentVersion');
    expect(sent).not.toHaveProperty('status');
  });

  it('keeps Agent phone optional and still omits blank phone', async () => {
    mockCallable.mockResolvedValue({
      data: {
        staff: {
          staffId: 'TB-AGT-000201',
          firstName: 'Agent',
          lastName: 'One',
          username: 'agent.one',
          email: 'agent@example.com',
          phone: null,
          role: 'agent',
          status: 'Active',
          storeId: null,
          boothId: null,
          assignmentVersion: 0,
          profileVersion: 1,
          passcodeSet: true,
          authProvisioned: false,
          createdAt: '2026-12-15T00:00:00.000Z',
        },
      },
    });

    await createBusinessStaff({
      firstName: 'Agent',
      lastName: 'One',
      email: 'agent@example.com',
      role: 'agent',
      passcode: '0123',
    });

    const sent = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.role).toBe('agent');
    expect(sent).not.toHaveProperty('phone');
    expect(sent).not.toHaveProperty('storeId');
    expect(sent).not.toHaveProperty('boothId');
  });

  it('forwards Agent phone trim-only without BA normalize requirement', async () => {
    mockCallable.mockResolvedValue({
      data: {
        staff: {
          staffId: 'TB-AGT-000202',
          firstName: 'Agent',
          lastName: 'Two',
          username: 'agent.two',
          email: 'agent2@example.com',
          phone: null,
          role: 'agent',
          status: 'Active',
          storeId: null,
          boothId: null,
          assignmentVersion: 0,
          profileVersion: 1,
          passcodeSet: true,
          authProvisioned: false,
          createdAt: '2026-12-15T00:00:00.000Z',
        },
      },
    });

    await createBusinessStaff({
      firstName: 'Agent',
      lastName: 'Two',
      email: 'agent2@example.com',
      role: 'agent',
      passcode: '0123',
      phone: '  custom-agent-phone  ',
    });

    const sent = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(sent.phone).toBe('custom-agent-phone');
  });
});

function directoryRow(
  staffId: string,
  role: 'agent' | 'business_admin' | string = staffId.startsWith('TB-BAD')
    ? 'business_admin'
    : 'agent'
) {
  return {
    staffId,
    firstName: 'Amina',
    lastName: 'Banda',
    username: staffId.toLowerCase(),
    email: `${staffId.toLowerCase()}@example.com`,
    phone: null,
    role,
    status: 'Active',
    storeId: null,
    boothId: null,
    assignmentVersion: 0,
    profileVersion: 1,
    passcodeSet: true,
    authProvisioned: false,
    createdAt: '2026-12-16T00:00:00.000Z',
  };
}

describe('listBusinessStaffAssignmentDirectory', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'owner-auth-1' });
  });

  it('follows a second page at page size 50 and stops when the token is null', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: {
          staff: [directoryRow('TB-AGT-000001')],
          nextPageToken: 'page-2',
        },
      })
      .mockResolvedValueOnce({
        data: {
          staff: [directoryRow('TB-AGT-000002')],
          nextPageToken: null,
        },
      });

    const staff = await listBusinessStaffAssignmentDirectory();

    expect(staff.map((row) => row.staffId)).toEqual([
      'TB-AGT-000001',
      'TB-AGT-000002',
    ]);
    expect(mockCallable).toHaveBeenCalledTimes(2);
    expect(mockCallable.mock.calls[0][0]).toEqual({
      pageSize: MAX_BUSINESS_STAFF_PAGE_SIZE,
    });
    expect(mockCallable.mock.calls[1][0]).toEqual({
      pageSize: MAX_BUSINESS_STAFF_PAGE_SIZE,
      pageToken: 'page-2',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      expect.anything(),
      'listBusinessStaff'
    );
  });

  it('rejects a repeated page token and does not return the earlier page', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: {
          staff: [directoryRow('TB-AGT-000001')],
          nextPageToken: 'page-2',
        },
      })
      .mockResolvedValueOnce({
        data: {
          staff: [directoryRow('TB-AGT-000002')],
          nextPageToken: 'page-2',
        },
      });

    await expect(listBusinessStaffAssignmentDirectory()).rejects.toMatchObject({
      kind: 'service_unavailable',
      message: BUSINESS_STAFF_ASSIGNMENT_REPEATED_PAGE_MESSAGE,
    });
    expect(mockCallable).toHaveBeenCalledTimes(2);
  });

  it('rejects when the page cap is exhausted with a further token', async () => {
    mockCallable.mockImplementation(async (payload: { pageToken?: string }) => {
      const index = payload.pageToken
        ? Number(payload.pageToken.replace('page-', ''))
        : 0;
      return {
        data: {
          staff: [directoryRow(`TB-AGT-${String(index + 1).padStart(6, '0')}`)],
          nextPageToken: `page-${index + 1}`,
        },
      };
    });

    await expect(listBusinessStaffAssignmentDirectory()).rejects.toMatchObject({
      kind: 'service_unavailable',
      message: BUSINESS_STAFF_ASSIGNMENT_PAGE_CAP_MESSAGE,
    });
    expect(mockCallable).toHaveBeenCalledTimes(
      MAX_BUSINESS_STAFF_ASSIGNMENT_PAGES
    );
  });

  it('fails the directory when a later page has a missing role', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: {
          staff: [directoryRow('TB-AGT-000001')],
          nextPageToken: 'page-2',
        },
      })
      .mockResolvedValueOnce({
        data: {
          staff: [directoryRow('TB-AGT-000002', '')],
          nextPageToken: null,
        },
      });

    await expect(listBusinessStaffAssignmentDirectory()).rejects.toMatchObject({
      message: 'Staff response had a missing or unknown role.',
    });
  });
});
