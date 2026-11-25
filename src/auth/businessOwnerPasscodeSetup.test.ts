import { describe, expect, it } from 'vitest';
import {
  AUTH_LINKING_PENDING_MESSAGE,
  SETUP_LINK_INVALID_MESSAGE,
  isAuthLinkingComplete,
  isAuthLinkingPending,
  mapBusinessOwnerPasscodeSetupError,
  parseCompleteBusinessOwnerPasscodeSetupResponse,
  validatePasscodeSetupForm,
} from './businessOwnerPasscodeSetup';

describe('validatePasscodeSetupForm', () => {
  it('requires a token and matching six-digit passcodes', () => {
    expect(
      validatePasscodeSetupForm({
        token: '',
        passcode: '123456',
        confirmPasscode: '123456',
      })
    ).toEqual({ ok: false, message: SETUP_LINK_INVALID_MESSAGE });

    expect(
      validatePasscodeSetupForm({
        token: 'tok',
        passcode: '12345',
        confirmPasscode: '12345',
      }).ok
    ).toBe(false);

    expect(
      validatePasscodeSetupForm({
        token: 'tok',
        passcode: '123456',
        confirmPasscode: '654321',
      })
    ).toMatchObject({ ok: false });

    expect(
      validatePasscodeSetupForm({
        token: 'tok',
        passcode: '123456',
        confirmPasscode: '123456',
      })
    ).toEqual({ ok: true });
  });
});

describe('parseCompleteBusinessOwnerPasscodeSetupResponse', () => {
  it('parses active Auth-linked success', () => {
    const parsed = parseCompleteBusinessOwnerPasscodeSetupResponse({
      businessOwnerId: 'TB-BOO-000001',
      businessId: 'TB-BIZ-000001',
      passcodeSaved: true,
      setupCompletedAt: '2026-11-20T00:00:00.000Z',
      ownerStatus: 'active',
    });
    expect(isAuthLinkingComplete(parsed)).toBe(true);
    expect(isAuthLinkingPending(parsed)).toBe(false);
  });

  it('parses pending Auth linking after passcode save', () => {
    const parsed = parseCompleteBusinessOwnerPasscodeSetupResponse({
      businessOwnerId: 'TB-BOO-000001',
      businessId: 'TB-BIZ-000001',
      passcodeSaved: true,
      setupCompletedAt: '2026-11-20T00:00:00.000Z',
      ownerStatus: 'pending_passcode_setup',
    });
    expect(isAuthLinkingPending(parsed)).toBe(true);
    expect(isAuthLinkingComplete(parsed)).toBe(false);
    expect(AUTH_LINKING_PENDING_MESSAGE.toLowerCase()).toContain(
      'still being completed'
    );
  });

  it('rejects incomplete payloads', () => {
    expect(() =>
      parseCompleteBusinessOwnerPasscodeSetupResponse({
        passcodeSaved: true,
        ownerStatus: 'active',
      })
    ).toThrow();
  });
});

describe('mapBusinessOwnerPasscodeSetupError', () => {
  it('maps missing/invalid/expired/used links uniformly', () => {
    expect(
      mapBusinessOwnerPasscodeSetupError({ code: 'functions/not-found' })
    ).toMatchObject({
      kind: 'invalid_link',
      message: SETUP_LINK_INVALID_MESSAGE,
    });
  });

  it('never echoes tokens or passcodes from server messages', () => {
    const mapped = mapBusinessOwnerPasscodeSetupError({
      code: 'functions/not-found',
      message: 'bad token=secret-token passcode=123456',
    });
    expect(mapped.message).toBe(SETUP_LINK_INVALID_MESSAGE);
    expect(mapped.message).not.toContain('secret-token');
    expect(mapped.message).not.toContain('123456');
  });
});
