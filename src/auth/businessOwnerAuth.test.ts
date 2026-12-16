import { describe, expect, it } from 'vitest';
import {
  mapBusinessOwnerAuthError,
  mapBusinessOwnerSessionToAuthenticatedUser,
  parseBusinessOwnerSession,
  parseSignInBusinessOwnerResponse,
} from './businessOwnerAuth';

describe('parseSignInBusinessOwnerResponse', () => {
  it('extracts customToken without requiring other fields', () => {
    expect(parseSignInBusinessOwnerResponse({ customToken: 'tok_abc' })).toEqual({
      customToken: 'tok_abc',
    });
  });

  it('rejects empty responses', () => {
    expect(() => parseSignInBusinessOwnerResponse({})).toThrow();
  });
});

describe('parseBusinessOwnerSession', () => {
  it('parses nested owner and business details', () => {
    const session = parseBusinessOwnerSession({
      owner: {
        businessOwnerId: 'TB-BOO-000001',
        fullName: 'Chileshe Mwamba',
        email: 'owner@example.com',
        accountStatus: 'Active',
      },
      business: {
        businessId: 'TB-BIZ-000001',
        businessName: 'Lusaka Central Express Agency',
      },
    });

    expect(session.owner.businessOwnerId).toBe('TB-BOO-000001');
    expect(session.business.businessName).toBe(
      'Lusaka Central Express Agency'
    );
  });

  it('parses a flat session payload', () => {
    const session = parseBusinessOwnerSession({
      businessOwnerId: 'TB-BOO-000002',
      fullName: 'Ada Owner',
      email: 'ada@example.com',
      businessId: 'TB-BIZ-000002',
      businessName: 'Ada Agency',
      status: 'Active',
    });
    expect(session.owner.fullName).toBe('Ada Owner');
    expect(session.business.businessId).toBe('TB-BIZ-000002');
  });
});

describe('mapBusinessOwnerSessionToAuthenticatedUser', () => {
  it('maps session fields into the existing AuthenticatedUser shape', () => {
    const user = mapBusinessOwnerSessionToAuthenticatedUser(
      {
        owner: {
          businessOwnerId: 'TB-BOO-000001',
          fullName: 'Chileshe Mwamba',
          email: 'owner@example.com',
          accountStatus: 'Active',
        },
        business: {
          businessId: 'TB-BIZ-000001',
          businessName: 'Lusaka Central Express Agency',
        },
      },
      'firebase-uid-1'
    );

    expect(user).toMatchObject({
      uid: 'firebase-uid-1',
      role: 'business_owner',
      roleLabel: 'Business Owner',
      authSource: 'firebase',
      businessId: 'TB-BIZ-000001',
      businessName: 'Lusaka Central Express Agency',
      businessOwnerId: 'TB-BOO-000001',
      email: 'owner@example.com',
      fullName: 'Chileshe Mwamba',
    });
    expect(user.initials).toBe('CM');
  });
});

describe('mapBusinessOwnerAuthError', () => {
  it('maps invalid credentials and throttling codes', () => {
    expect(mapBusinessOwnerAuthError({ code: 'functions/unauthenticated' })).toMatchObject({
      kind: 'invalid_credentials',
      message: 'The email or passcode is incorrect.',
    });
    expect(
      mapBusinessOwnerAuthError({ code: 'functions/resource-exhausted' })
    ).toMatchObject({ kind: 'throttled' });
    expect(
      mapBusinessOwnerAuthError({ code: 'functions/permission-denied' })
    ).toMatchObject({ kind: 'missing_access' });
    expect(
      mapBusinessOwnerAuthError({ code: 'functions/unavailable' })
    ).toMatchObject({ kind: 'service_unavailable' });
  });

  it('never echoes server secrets or custom tokens in mapped messages', () => {
    const mapped = mapBusinessOwnerAuthError({
      code: 'functions/invalid-argument',
      message: 'bad passcode secret-value customToken=abc',
    });
    expect(mapped.message).toBe('The email or passcode is incorrect.');
    expect(mapped.message.toLowerCase()).not.toContain('customtoken');
    expect(mapped.message.toLowerCase()).not.toContain('secret-value');
    expect(mapped.message).not.toContain('abc');
  });
});
