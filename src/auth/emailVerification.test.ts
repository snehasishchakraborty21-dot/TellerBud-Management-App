import { describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
import {
  emailVerificationInboxMessage,
  requestEmailVerificationForUser,
} from './emailVerification';
import { evaluateSuperAdminAccess } from './superAdminAuth';

function fakeUser(overrides: Partial<User> = {}): User {
  return {
    emailVerified: false,
    email: 'admin@tellerbud.co.zm',
    uid: 'uid-1',
    ...overrides,
  } as User;
}

describe('requestEmailVerificationForUser', () => {
  it('sends verification for an unverified signed-in user', async () => {
    const sendFn = vi.fn().mockResolvedValue(undefined);
    const result = await requestEmailVerificationForUser(fakeUser(), sendFn);
    expect(result).toEqual({ ok: true });
    expect(sendFn).toHaveBeenCalledTimes(1);
  });

  it('refuses to send when the email is already verified', async () => {
    const sendFn = vi.fn().mockResolvedValue(undefined);
    const result = await requestEmailVerificationForUser(
      fakeUser({ emailVerified: true }),
      sendFn
    );
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(result.reason).toBe('already_verified');
    }
    expect(sendFn).not.toHaveBeenCalled();
  });

  it('maps send failures without exposing links', async () => {
    const sendFn = vi.fn().mockRejectedValue(new Error('quota'));
    const result = await requestEmailVerificationForUser(fakeUser(), sendFn);
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(result.reason).toBe('send_failed');
      expect(result.message.toLowerCase()).not.toContain('http');
      expect(result.message.toLowerCase()).not.toContain('oobcode');
    }
  });
});

describe('email verification does not unlock Super Admin', () => {
  it('keeps unverified users rejected by the existing role gate', () => {
    const result = evaluateSuperAdminAccess({
      emailVerified: false,
      claims: { tellerbudRole: 'superAdmin' },
      uid: 'uid-1',
      email: 'admin@tellerbud.co.zm',
    });
    expect(result).toMatchObject({ ok: false, reason: 'unverified_email' });
  });

  it('builds a check-your-inbox message that names the email', () => {
    expect(emailVerificationInboxMessage('admin@tellerbud.co.zm')).toContain(
      'Check your inbox'
    );
    expect(emailVerificationInboxMessage('admin@tellerbud.co.zm')).toContain(
      'admin@tellerbud.co.zm'
    );
    expect(emailVerificationInboxMessage('admin@tellerbud.co.zm')).toContain(
      'sign in again'
    );
  });
});
