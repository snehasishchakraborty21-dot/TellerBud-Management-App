import { describe, expect, it } from 'vitest';
import {
  BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE,
  BA_PASSCODE_CHANGED_SIGN_IN_NOTICE,
  isValidBusinessAdminSelfServicePasscode,
  mapBusinessAdminChangePasscodeError,
  parseChangeBusinessAdminPasscodeResponse,
  validateBusinessAdminChangePasscodeFields,
} from './businessAdminAuth';

describe('Business Admin self-service passcode helpers', () => {
  it('validates 5–12 digit BA passcodes and requires a different new passcode', () => {
    expect(isValidBusinessAdminSelfServicePasscode('1234')).toBe(false);
    expect(isValidBusinessAdminSelfServicePasscode('12345')).toBe(true);
    expect(isValidBusinessAdminSelfServicePasscode('123456789012')).toBe(true);
    expect(isValidBusinessAdminSelfServicePasscode('1234567890123')).toBe(
      false
    );

    expect(
      validateBusinessAdminChangePasscodeFields({
        currentPasscode: '12345',
        newPasscode: '12345',
        confirmPasscode: '12345',
      })
    ).toMatch(/different/i);

    expect(
      validateBusinessAdminChangePasscodeFields({
        currentPasscode: '12345',
        newPasscode: '67890',
        confirmPasscode: '67891',
      })
    ).toMatch(/confirm/i);

    expect(
      validateBusinessAdminChangePasscodeFields({
        currentPasscode: '12345',
        newPasscode: '67890',
        confirmPasscode: '67890',
      })
    ).toBeNull();
  });

  it('maps wrong-current, lockout, invalid-argument, inactive-session, network', () => {
    expect(
      mapBusinessAdminChangePasscodeError({
        code: 'functions/permission-denied',
        message: 'Wrong current passcode',
      }).kind
    ).toBe('wrong_current');

    expect(
      mapBusinessAdminChangePasscodeError({
        code: 'functions/resource-exhausted',
        message: 'Too many attempts',
      }).kind
    ).toBe('lockout');

    expect(
      mapBusinessAdminChangePasscodeError({
        code: 'functions/invalid-argument',
        message: 'Invalid',
      }).kind
    ).toBe('invalid_argument');

    expect(
      mapBusinessAdminChangePasscodeError({
        code: 'functions/unauthenticated',
        message: 'Session inactive',
      }).kind
    ).toBe('inactive_session');

    expect(
      mapBusinessAdminChangePasscodeError({
        code: 'functions/unavailable',
        message: 'network',
      }).kind
    ).toBe('service_unavailable');
  });

  it('accepts success only when passcodeChanged is true', () => {
    expect(parseChangeBusinessAdminPasscodeResponse({ passcodeChanged: true })).toEqual({
      passcodeChanged: true,
    });
    expect(() =>
      parseChangeBusinessAdminPasscodeResponse({ passcodeChanged: false })
    ).toThrow();
    expect(() => parseChangeBusinessAdminPasscodeResponse({})).toThrow();
  });

  it('keeps success and ambiguous notices free of passcode material', () => {
    expect(BA_PASSCODE_CHANGED_SIGN_IN_NOTICE).toBe(
      'Passcode updated. Sign in with your new passcode.'
    );
    expect(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE).toMatch(/Owner/i);
    expect(BA_PASSCODE_CHANGE_AMBIGUOUS_NOTICE).toMatch(
      /administrative Reset Passcode/i
    );
    expect(BA_PASSCODE_CHANGED_SIGN_IN_NOTICE).not.toMatch(/\d{5}/);
  });
});
