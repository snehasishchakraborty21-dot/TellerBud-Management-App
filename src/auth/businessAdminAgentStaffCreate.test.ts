import { describe, expect, it } from 'vitest';
import {
  assertValidBaAgentCreateIdempotencyKey,
  buildCreateBusinessAdminAgentStaffPayload,
  businessAdminAgentCreateIntentFingerprint,
  generateBusinessAdminAgentCreateIdempotencyKey,
  normalizeOptionalBaAgentPhone,
  parseCreateBusinessAdminAgentStaffResponse,
  validateCreateBusinessAdminAgentStaffForm,
} from './businessAdminStaff';

describe('BA Create Agent validation and parsers', () => {
  it('validates required fields, email, phone, and four-digit passcode', () => {
    expect(
      validateCreateBusinessAdminAgentStaffForm({
        firstName: '',
        lastName: 'Banda',
        username: '',
        email: 'a@b.co',
        phone: '',
        passcode: '1234',
        confirmPasscode: '1234',
      })
    ).toMatch(/firstName/i);

    expect(
      validateCreateBusinessAdminAgentStaffForm({
        firstName: 'Mwape',
        lastName: 'Banda',
        username: '',
        email: 'not-an-email',
        phone: '',
        passcode: '1234',
        confirmPasscode: '1234',
      })
    ).toMatch(/email/i);

    expect(
      validateCreateBusinessAdminAgentStaffForm({
        firstName: 'Mwape',
        lastName: 'Banda',
        username: '',
        email: 'mwape@example.com',
        phone: '123',
        passcode: '1234',
        confirmPasscode: '1234',
      })
    ).toMatch(/phone/i);

    expect(
      validateCreateBusinessAdminAgentStaffForm({
        firstName: 'Mwape',
        lastName: 'Banda',
        username: '',
        email: 'mwape@example.com',
        phone: '',
        passcode: '12345',
        confirmPasscode: '12345',
      })
    ).toMatch(/exactly 4 digits/i);

    expect(
      validateCreateBusinessAdminAgentStaffForm({
        firstName: 'Mwape',
        lastName: 'Banda',
        username: '',
        email: 'mwape@example.com',
        phone: '',
        passcode: '0123',
        confirmPasscode: '0124',
      })
    ).toMatch(/confirmation/i);

    expect(
      validateCreateBusinessAdminAgentStaffForm({
        firstName: 'Mwape',
        lastName: 'Banda',
        username: 'mwape.banda',
        email: 'mwape@example.com',
        phone: '0977123456',
        passcode: '0123',
        confirmPasscode: '0123',
      })
    ).toBeNull();
  });

  it('normalizes Zambian phone and builds Agent-only payload', () => {
    expect(normalizeOptionalBaAgentPhone('0977123456')).toEqual({
      ok: true,
      phone: '+260977123456',
    });

    const payload = buildCreateBusinessAdminAgentStaffPayload({
      firstName: 'Mwape',
      lastName: 'Banda',
      email: 'Mwape@Example.com',
      phone: '0977123456',
      passcode: '0123',
      idempotencyKey: 'baagt_testkey01',
    });

    expect(payload).toEqual({
      firstName: 'Mwape',
      lastName: 'Banda',
      email: 'mwape@example.com',
      phone: '+260977123456',
      passcode: '0123',
      idempotencyKey: 'baagt_testkey01',
    });
    expect(payload).not.toHaveProperty('role');
    expect(payload).not.toHaveProperty('businessId');
    expect(payload).not.toHaveProperty('status');
    expect(payload).not.toHaveProperty('storeId');
    expect(payload).not.toHaveProperty('authUid');
  });

  it('parses create response without retaining passcode/authUid on view', () => {
    const parsed = parseCreateBusinessAdminAgentStaffResponse({
      staff: {
        staffId: 'TB-AGT-000042',
        firstName: 'Mwape',
        lastName: 'Banda',
        role: 'agent',
        status: 'Active',
        storeId: null,
        boothId: null,
        assignmentVersion: 0,
        username: 'mwape.banda',
        email: 'secret@example.com',
        phone: '+260977123456',
        passcodeSet: true,
        authProvisioned: false,
        createdAt: '2026-12-08T10:00:00.000Z',
      },
      created: true,
      passcode: '0123',
    });
    expect(parsed.staff.staffId).toBe('TB-AGT-000042');
    expect(parsed.created).toBe(true);
    expect(parsed.staff.email).toBe('secret@example.com');
    expect(JSON.stringify(parsed)).not.toMatch(/0123|passcodeSet|authUid/i);
    expect(parsed).not.toHaveProperty('passcode');
  });

  it('generates idempotency keys and fingerprints intents', () => {
    const key = generateBusinessAdminAgentCreateIdempotencyKey();
    expect(assertValidBaAgentCreateIdempotencyKey(key)).toBe(key);
    const a = businessAdminAgentCreateIntentFingerprint({
      firstName: 'A',
      lastName: 'B',
      username: '',
      email: 'a@b.co',
      phone: '',
      passcode: '1234',
    });
    const b = businessAdminAgentCreateIntentFingerprint({
      firstName: 'A',
      lastName: 'B',
      username: '',
      email: 'a@b.co',
      phone: '',
      passcode: '1235',
    });
    expect(a).not.toBe(b);
  });
});
