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
  getFunctionsRegion: () => 'us-central1',
}));

const employee = {
  executiveId: 'TB-EMP-000001',
  name: 'Ada Executive',
  jobTitle: 'Onboarding Executive',
  status: 'active',
  phoneE164: '+260970026001',
  authLinked: true,
  createdAt: '2026-12-13T00:00:00.000Z',
  updatedAt: '2026-12-13T00:00:00.000Z',
};

describe('adminTellerBudEmployeesService', () => {
  beforeEach(async () => {
    callableMock.mockReset();
    httpsCallableMock.mockClear();
    currentUserRef.current = { uid: 'sa-uid' };
    const { resetAdminTellerBudEmployeeClientState } = await import(
      './adminTellerBudEmployeesService'
    );
    resetAdminTellerBudEmployeeClientState();
  });

  it('lists employees through the Super Admin session without role or business id', async () => {
    callableMock.mockResolvedValueOnce({
      data: { employees: [employee], nextPageToken: 'next' },
    });
    const { listAdminTellerBudEmployees } = await import(
      './adminTellerBudEmployeesService'
    );

    const result = await listAdminTellerBudEmployees({
      pageSize: 10,
      status: 'inactive',
    });

    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'listAdminTellerBudEmployees'
    );
    expect(callableMock).toHaveBeenCalledWith({
      pageSize: 10,
      status: 'inactive',
    });
    expect(result.employees[0].executiveId).toBe('TB-EMP-000001');
    expect(result.nextPageToken).toBe('next');
    expect(callableMock.mock.calls[0][0]).not.toHaveProperty('role');
    expect(callableMock.mock.calls[0][0]).not.toHaveProperty('businessId');
  });

  it('gets one employee and pages history', async () => {
    callableMock
      .mockResolvedValueOnce({ data: { employee } })
      .mockResolvedValueOnce({
        data: {
          events: [
            {
              eventId: 'evt_1',
              action: 'employee_deactivated',
              actorUid: 'sa-uid',
              occurredAt: '2026-12-13T01:00:00.000Z',
              previousStatus: 'active',
              newStatus: 'inactive',
            },
          ],
          nextPageToken: null,
        },
      });
    const { getAdminTellerBudEmployee, listAdminTellerBudEmployeeHistory } =
      await import('./adminTellerBudEmployeesService');

    await expect(getAdminTellerBudEmployee('TB-EMP-000001')).resolves.toEqual({
      employee: {
        executiveId: employee.executiveId,
        name: employee.name,
        jobTitle: employee.jobTitle,
        status: employee.status,
        phoneE164: employee.phoneE164,
        authLinked: employee.authLinked,
        createdAt: employee.createdAt,
        updatedAt: employee.updatedAt,
      },
    });
    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'getAdminTellerBudEmployee'
    );

    const history = await listAdminTellerBudEmployeeHistory({
      executiveId: 'TB-EMP-000001',
      pageSize: 5,
      pageToken: 'hist_1',
    });
    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'listAdminTellerBudEmployeeHistory'
    );
    expect(callableMock).toHaveBeenLastCalledWith({
      executiveId: 'TB-EMP-000001',
      pageSize: 5,
      pageToken: 'hist_1',
    });
    expect(history.events[0].action).toBe('employee_deactivated');
  });

  it('rejects calls when there is no signed-in Super Admin session', async () => {
    currentUserRef.current = null;
    const { listAdminTellerBudEmployees } = await import(
      './adminTellerBudEmployeesService'
    );
    await expect(listAdminTellerBudEmployees()).rejects.toMatchObject({
      kind: 'unauthenticated',
    });
    expect(callableMock).not.toHaveBeenCalled();
  });

  it('creates with an idempotency key and reuses it for the same details', async () => {
    callableMock
      .mockRejectedValueOnce({ code: 'functions/unavailable' })
      .mockResolvedValueOnce({
        data: { employee, created: true },
      });
    const { createAdminTellerBudEmployee } = await import(
      './adminTellerBudEmployeesService'
    );

    await expect(
      createAdminTellerBudEmployee({
        name: 'Ada Executive',
        phoneE164: '+260970026001',
        jobTitle: 'Onboarding Executive',
      })
    ).rejects.toMatchObject({ kind: 'ambiguous' });

    const firstPayload = callableMock.mock.calls[0][0] as {
      idempotencyKey: string;
      name: string;
      phoneE164: string;
    };
    expect(firstPayload.name).toBe('Ada Executive');
    expect(firstPayload.phoneE164).toBe('+260970026001');
    expect(firstPayload.idempotencyKey).toMatch(/^[A-Za-z0-9_-]{8,128}$/);
    expect(firstPayload).not.toHaveProperty('role');
    expect(firstPayload).not.toHaveProperty('authUid');
    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'createAdminTellerBudEmployee'
    );

    const created = await createAdminTellerBudEmployee({
      name: 'Ada Executive',
      phoneE164: '+260970026001',
      jobTitle: 'Onboarding Executive',
    });
    expect(created.created).toBe(true);
    expect(callableMock.mock.calls[1][0].idempotencyKey).toBe(
      firstPayload.idempotencyKey
    );
    expect(callableMock).toHaveBeenCalledTimes(2);
  });

  it('does not blindly resubmit create after an ambiguous outcome', async () => {
    callableMock
      .mockRejectedValueOnce({ code: 'functions/deadline-exceeded' })
      .mockResolvedValueOnce({
        data: { employees: [employee], nextPageToken: null },
      });
    const { createAdminTellerBudEmployeeWithReconcile } = await import(
      './adminTellerBudEmployeesService'
    );

    const result = await createAdminTellerBudEmployeeWithReconcile({
      name: 'Ada Executive',
      phoneE164: '+260970026001',
      jobTitle: 'Onboarding Executive',
      idempotencyKey: 'create_key_01',
    });

    expect(result).toMatchObject({
      ok: true,
      reconciled: true,
      result: { created: false, employee: { executiveId: 'TB-EMP-000001' } },
    });
    const createCalls = httpsCallableMock.mock.calls.filter(
      (call) => call[1] === 'createAdminTellerBudEmployee'
    );
    expect(createCalls).toHaveLength(1);
    expect(httpsCallableMock.mock.calls.map((call) => call[1])).toEqual([
      'createAdminTellerBudEmployee',
      'listAdminTellerBudEmployees',
    ]);
  });

  it('leaves an unresolved create ambiguous and keeps the same key', async () => {
    callableMock
      .mockRejectedValueOnce({ code: 'functions/internal' })
      .mockResolvedValueOnce({
        data: { employees: [], nextPageToken: null },
      });
    const { createAdminTellerBudEmployeeWithReconcile } = await import(
      './adminTellerBudEmployeesService'
    );

    const result = await createAdminTellerBudEmployeeWithReconcile({
      name: 'Ada Executive',
      phoneE164: '+260970026001',
      idempotencyKey: 'create_key_02',
    });

    expect(result).toMatchObject({
      ok: false,
      needsRefresh: true,
      idempotencyKey: 'create_key_02',
      error: { kind: 'ambiguous' },
    });
    expect(
      httpsCallableMock.mock.calls.filter(
        (call) => call[1] === 'createAdminTellerBudEmployee'
      )
    ).toHaveLength(1);
  });

  it('deactivates and reactivates with executiveId only', async () => {
    callableMock
      .mockResolvedValueOnce({
        data: {
          employee: { ...employee, status: 'inactive' },
          changed: true,
        },
      })
      .mockResolvedValueOnce({
        data: { employee, changed: true },
      });
    const {
      deactivateAdminTellerBudEmployee,
      reactivateAdminTellerBudEmployee,
    } = await import('./adminTellerBudEmployeesService');

    await expect(
      deactivateAdminTellerBudEmployee('TB-EMP-000001')
    ).resolves.toMatchObject({ changed: true, employee: { status: 'inactive' } });
    expect(callableMock).toHaveBeenCalledWith({ executiveId: 'TB-EMP-000001' });
    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'deactivateAdminTellerBudEmployee'
    );

    await expect(
      reactivateAdminTellerBudEmployee('TB-EMP-000001')
    ).resolves.toMatchObject({ changed: true, employee: { status: 'active' } });
    expect(httpsCallableMock).toHaveBeenCalledWith(
      functionsRef.current,
      'reactivateAdminTellerBudEmployee'
    );
  });

  it('reconciles ambiguous deactivate by reread and does not resubmit', async () => {
    callableMock
      .mockRejectedValueOnce({ code: 'functions/unavailable' })
      .mockResolvedValueOnce({
        data: { employee: { ...employee, status: 'inactive' } },
      });
    const { deactivateAdminTellerBudEmployeeWithReconcile } = await import(
      './adminTellerBudEmployeesService'
    );

    const result = await deactivateAdminTellerBudEmployeeWithReconcile(
      'TB-EMP-000001'
    );
    expect(result).toMatchObject({
      ok: true,
      reconciled: true,
      result: { changed: false, employee: { status: 'inactive' } },
    });
    expect(httpsCallableMock.mock.calls.map((call) => call[1])).toEqual([
      'deactivateAdminTellerBudEmployee',
      'getAdminTellerBudEmployee',
    ]);
  });

  it('does not claim reactivate success when the reread is still inactive', async () => {
    callableMock
      .mockRejectedValueOnce({ code: 'functions/deadline-exceeded' })
      .mockResolvedValueOnce({
        data: { employee: { ...employee, status: 'inactive' } },
      });
    const { reactivateAdminTellerBudEmployeeWithReconcile } = await import(
      './adminTellerBudEmployeesService'
    );

    const result = await reactivateAdminTellerBudEmployeeWithReconcile(
      'TB-EMP-000001'
    );
    expect(result).toMatchObject({
      ok: false,
      needsRefresh: true,
      error: { kind: 'ambiguous' },
    });
    expect(
      httpsCallableMock.mock.calls.filter(
        (call) => call[1] === 'reactivateAdminTellerBudEmployee'
      )
    ).toHaveLength(1);
  });

  it('maps already-exists create conflicts without retrying', async () => {
    callableMock.mockRejectedValueOnce({
      code: 'functions/already-exists',
      message: 'This phone is already linked to another TellerBud employee.',
    });
    const { createAdminTellerBudEmployee } = await import(
      './adminTellerBudEmployeesService'
    );

    await expect(
      createAdminTellerBudEmployee({
        name: 'Ada Executive',
        phoneE164: '+260970026001',
        idempotencyKey: 'create_key_03',
      })
    ).rejects.toMatchObject({ kind: 'already_exists' });
    expect(callableMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a reused idempotency key with different employee details', async () => {
    callableMock.mockRejectedValueOnce({ code: 'functions/unavailable' });
    const { createAdminTellerBudEmployee } = await import(
      './adminTellerBudEmployeesService'
    );

    await expect(
      createAdminTellerBudEmployee({
        name: 'Ada Executive',
        phoneE164: '+260970026001',
        idempotencyKey: 'shared_key_01',
      })
    ).rejects.toMatchObject({ kind: 'ambiguous' });

    await expect(
      createAdminTellerBudEmployee({
        name: 'Other Executive',
        phoneE164: '+260970026002',
        idempotencyKey: 'shared_key_01',
      })
    ).rejects.toMatchObject({ kind: 'failed_precondition' });
    expect(callableMock).toHaveBeenCalledTimes(1);
  });
});
