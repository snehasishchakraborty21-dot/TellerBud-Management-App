import type { AuthenticatedUser } from '../types/auth';

/**
 * Development-only Business Owner / Admin demo authentication.
 *
 * Guard order is intentional:
 * 1) explicit allowDemo === false (unit tests)
 * 2) import.meta.env.PROD early return — Vite constant-folds this in
 *    production builds so credential literals below are dead-code eliminated.
 *
 * Do not add a production path that can reach the credential block
 * (e.g. allowDemo === true in PROD), or passwords will ship in the bundle.
 */
export function attemptDemoBusinessLogin(
  email: string,
  password: string,
  options?: { allowDemo?: boolean }
): AuthenticatedUser | null {
  if (options?.allowDemo === false) {
    return null;
  }
  if (import.meta.env.PROD) {
    return null;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const pwd = password;

  if (
    (normalizedEmail === 'test1@gmail.com' && pwd === '12345') ||
    (normalizedEmail === 'chileshe.mwamba@lusakaagency.zm' &&
      (pwd === '12345' || pwd === 'password123'))
  ) {
    return {
      uid: 'USR-BO-001',
      fullName: 'Chileshe Mwamba',
      email: 'chileshe.mwamba@lusakaagency.zm',
      role: 'business_owner',
      roleLabel: 'Business Owner',
      businessId: 'BIZ-LUS-001',
      businessName: 'Lusaka Central Express Agency',
      initials: 'CM',
      accountStatus: 'Active',
      authSource: 'local',
    };
  }

  if (
    (normalizedEmail === 'test2@gmail.com' && pwd === '12345') ||
    (normalizedEmail === 'mwape.banda@lusakaagency.zm' &&
      (pwd === '12345' || pwd === 'password123'))
  ) {
    return {
      uid: 'USR-BA-001',
      fullName: 'Mwape Banda',
      email: 'mwape.banda@lusakaagency.zm',
      role: 'business_admin',
      roleLabel: 'Business Admin',
      businessId: 'BIZ-LUS-001',
      businessName: 'Lusaka Central Express Agency',
      initials: 'MB',
      accountStatus: 'Active',
      authSource: 'local',
    };
  }

  return null;
}

/** Default passwords accepted only for local org/registered-owner demo flows. */
export function isDemoPasswordAllowed(
  password: string,
  options?: { allowDemo?: boolean }
): boolean {
  if (options?.allowDemo === false) {
    return false;
  }
  if (import.meta.env.PROD) {
    return false;
  }
  return (
    password === '12345' ||
    password === 'password123' ||
    password === 'admin123'
  );
}
