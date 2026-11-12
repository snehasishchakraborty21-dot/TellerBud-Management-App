import { describe, expect, it } from 'vitest';
import {
  evaluateSuperAdminAccess,
  isForgedSuperAdminStorage,
  restoreNonSuperAdminSessionFromStorage,
  SUPER_ADMIN_CLAIM_VALUE,
  TELLERBUD_ROLE_CLAIM,
} from './superAdminAuth';

describe('evaluateSuperAdminAccess', () => {
  const base = {
    uid: 'firebase-uid-1',
    email: 'admin@tellerbud.co.zm',
    displayName: 'TellerBud Admin',
  };

  it('accepts a verified user with the exact tellerbudRole superAdmin claim', () => {
    const result = evaluateSuperAdminAccess({
      ...base,
      emailVerified: true,
      claims: { [TELLERBUD_ROLE_CLAIM]: SUPER_ADMIN_CLAIM_VALUE },
    });

    expect(result).toMatchObject({
      ok: true,
      user: {
        role: 'super_admin',
        authSource: 'firebase',
        email: 'admin@tellerbud.co.zm',
      },
    });
  });

  it('rejects an unverified email even with a valid claim', () => {
    const result = evaluateSuperAdminAccess({
      ...base,
      emailVerified: false,
      claims: { [TELLERBUD_ROLE_CLAIM]: SUPER_ADMIN_CLAIM_VALUE },
    });

    expect(result).toMatchObject({ ok: false, reason: 'unverified_email' });
  });

  it('rejects a missing tellerbudRole claim', () => {
    const result = evaluateSuperAdminAccess({
      ...base,
      emailVerified: true,
      claims: {},
    });

    expect(result).toMatchObject({ ok: false, reason: 'missing_claim' });
  });

  it('rejects a wrong tellerbudRole claim value', () => {
    const result = evaluateSuperAdminAccess({
      ...base,
      emailVerified: true,
      claims: { [TELLERBUD_ROLE_CLAIM]: 'admin' },
    });

    expect(result).toMatchObject({ ok: false, reason: 'wrong_claim' });
  });

  it('rejects a Business Owner style claim and never elevates to super_admin', () => {
    const result = evaluateSuperAdminAccess({
      ...base,
      email: 'owner@lusakaagency.zm',
      emailVerified: true,
      claims: { [TELLERBUD_ROLE_CLAIM]: 'businessOwner' },
    });

    expect(result).toMatchObject({ ok: false, reason: 'business_owner' });
  });
});

describe('restoreNonSuperAdminSessionFromStorage', () => {
  it('rejects a forged stored Super Admin role', () => {
    const forged = {
      uid: 'forged-uid',
      fullName: 'Forged Admin',
      email: 'forged@example.com',
      role: 'super_admin',
      roleLabel: 'TellerBud Admin',
      initials: 'FA',
      accountStatus: 'Active',
    };

    expect(isForgedSuperAdminStorage(forged)).toBe(true);
    expect(restoreNonSuperAdminSessionFromStorage(forged)).toBeNull();
  });

  it('restores a Business Owner local session without unlocking Super Admin', () => {
    const owner = {
      uid: 'USR-BO-001',
      fullName: 'Chileshe Mwamba',
      email: 'chileshe.mwamba@lusakaagency.zm',
      role: 'business_owner',
      roleLabel: 'Business Owner',
      businessId: 'BIZ-LUS-001',
      initials: 'CM',
      accountStatus: 'Active',
    };

    const restored = restoreNonSuperAdminSessionFromStorage(owner);
    expect(restored).not.toBeNull();
    expect(restored?.role).toBe('business_owner');
    expect(restored?.authSource).toBe('local');
    expect(restored?.role).not.toBe('super_admin');
  });
});
