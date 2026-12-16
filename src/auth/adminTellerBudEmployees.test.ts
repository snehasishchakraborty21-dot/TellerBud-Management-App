import { describe, expect, it } from 'vitest';
import {
  adminTellerBudEmployeesErrorMessage,
  assertAdminTellerBudEmployeeId,
  assertAdminTellerBudEmployeeIdempotencyKey,
  generateAdminTellerBudEmployeeIdempotencyKey,
  mapAdminTellerBudEmployeesError,
  normalizeAdminTellerBudEmployeeJobTitle,
  normalizeAdminTellerBudEmployeeName,
  normalizeAdminTellerBudEmployeePhone,
  parseCreateAdminTellerBudEmployeeResponse,
  parseGetAdminTellerBudEmployeeResponse,
  parseListAdminTellerBudEmployeeHistoryResponse,
  parseListAdminTellerBudEmployeesResponse,
  parseMutateAdminTellerBudEmployeeStatusResponse,
  reconcileAdminTellerBudEmployeeStatus,
} from './adminTellerBudEmployees';

const employee = {
  executiveId: 'TB-EMP-000001',
  name: 'Ada Executive',
  jobTitle: 'Onboarding Executive',
  status: 'active' as const,
  phoneE164: '+260970026001',
  authLinked: true,
  createdAt: '2026-12-13T00:00:00.000Z',
  updatedAt: '2026-12-13T00:00:00.000Z',
  authUid: 'should-not-surface',
  seedProvenance: 'hidden',
};

describe('adminTellerBudEmployees validation', () => {
  it('parses an allowlisted employee and drops private fields', () => {
    const parsed = parseGetAdminTellerBudEmployeeResponse({ employee });
    expect(parsed.employee).toEqual({
      executiveId: 'TB-EMP-000001',
      name: 'Ada Executive',
      jobTitle: 'Onboarding Executive',
      status: 'active',
      phoneE164: '+260970026001',
      authLinked: true,
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
    });
    expect(parsed.employee).not.toHaveProperty('authUid');
    expect(parsed.employee).not.toHaveProperty('seedProvenance');
  });

  it('parses list and history pages', () => {
    expect(
      parseListAdminTellerBudEmployeesResponse({
        employees: [employee, { ...employee, executiveId: 'TB-EMP-000002', status: 'inactive' }],
        nextPageToken: 'tok_1',
      }).employees.map((row) => row.status)
    ).toEqual(['active', 'inactive']);

    const history = parseListAdminTellerBudEmployeeHistoryResponse({
      events: [
        {
          eventId: 'evt_1',
          action: 'employee_created',
          actorUid: 'sa-uid',
          occurredAt: '2026-12-13T00:00:00.000Z',
          previousStatus: 'provisioning',
          newStatus: 'active',
        },
      ],
      nextPageToken: null,
    });
    expect(history.events).toHaveLength(1);
    expect(history.nextPageToken).toBeNull();
  });

  it('rejects malformed list rows and incomplete mutation payloads', () => {
    expect(() =>
      parseListAdminTellerBudEmployeesResponse({
        employees: [{ ...employee, status: 'Active' }],
        nextPageToken: null,
      })
    ).toThrow();
    try {
      parseCreateAdminTellerBudEmployeeResponse({ employee });
      throw new Error('expected parse failure');
    } catch (err) {
      expect(err).toMatchObject({ kind: 'ambiguous' });
    }
    try {
      parseMutateAdminTellerBudEmployeeStatusResponse({
        employee,
        changed: 'yes',
      });
      throw new Error('expected parse failure');
    } catch (err) {
      expect(err).toMatchObject({ kind: 'ambiguous' });
    }
  });

  it('validates create fields and idempotency keys', () => {
    expect(normalizeAdminTellerBudEmployeeName('  Ada Executive  ')).toBe(
      'Ada Executive'
    );
    expect(normalizeAdminTellerBudEmployeePhone('+260970026001')).toBe(
      '+260970026001'
    );
    expect(normalizeAdminTellerBudEmployeeJobTitle('  Lead  ')).toBe('Lead');
    expect(() => normalizeAdminTellerBudEmployeePhone('0970026001')).toThrow();
    expect(() => assertAdminTellerBudEmployeeId('TB-EMP-1')).toThrow();
    expect(assertAdminTellerBudEmployeeId(' TB-EMP-000001 ')).toBe(
      'TB-EMP-000001'
    );
    const key = generateAdminTellerBudEmployeeIdempotencyKey();
    expect(assertAdminTellerBudEmployeeIdempotencyKey(key)).toBe(key);
    expect(() => assertAdminTellerBudEmployeeIdempotencyKey('short')).toThrow();
  });

  it('maps callable errors and mutation timeouts to ambiguous', () => {
    expect(
      mapAdminTellerBudEmployeesError({ code: 'functions/unauthenticated' })
    ).toMatchObject({ kind: 'unauthenticated' });
    expect(
      mapAdminTellerBudEmployeesError({ code: 'permission-denied' })
    ).toMatchObject({ kind: 'permission' });
    expect(
      mapAdminTellerBudEmployeesError({ code: 'functions/already-exists' })
    ).toMatchObject({ kind: 'already_exists' });
    expect(
      mapAdminTellerBudEmployeesError({ code: 'functions/failed-precondition' })
    ).toMatchObject({ kind: 'failed_precondition' });
    expect(
      mapAdminTellerBudEmployeesError(
        { code: 'functions/unavailable' },
        { mutation: true }
      )
    ).toMatchObject({ kind: 'ambiguous' });
    expect(
      mapAdminTellerBudEmployeesError({ code: 'functions/unavailable' })
    ).toMatchObject({ kind: 'service_unavailable' });
    expect(
      mapAdminTellerBudEmployeesError(
        { code: 'deadline-exceeded' },
        { mutation: true }
      )
    ).toMatchObject({ kind: 'ambiguous' });
    expect(adminTellerBudEmployeesErrorMessage('ambiguous')).toMatch(
      /could not be confirmed/i
    );
  });

  it('reconciles status mutations only when the reread matches the target', () => {
    expect(
      reconcileAdminTellerBudEmployeeStatus({ status: 'inactive' }, 'inactive')
    ).toBe('applied');
    expect(
      reconcileAdminTellerBudEmployeeStatus({ status: 'active' }, 'inactive')
    ).toBe('unchanged');
    expect(
      reconcileAdminTellerBudEmployeeStatus(
        { status: 'provisioning' },
        'inactive'
      )
    ).toBe('conflict');
  });
});
