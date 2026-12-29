import { describe, expect, it } from 'vitest';
import {
  EXECUTIVE_NAVIGATION_CONFIG,
  getNavigationConfigForRole,
} from './navigation';
import type { UserRole } from '../types/auth';

function labelsFor(
  role?: UserRole | null,
  isProd = false,
  authSource: 'firebase' | 'local' | null = 'firebase'
): string[] {
  return getNavigationConfigForRole(role, isProd, authSource).flatMap((group) =>
    group.items.flatMap((item) => [
      item.label,
      ...(item.children ?? []).map((child) => child.label),
    ])
  );
}

function pathsFor(
  role?: UserRole | null,
  isProd = false,
  authSource: 'firebase' | 'local' | null = 'firebase'
): string[] {
  return getNavigationConfigForRole(role, isProd, authSource).flatMap((group) =>
    group.items.flatMap((item) => [
      item.path,
      ...(item.children ?? []).map((child) => child.path),
    ])
  );
}

describe('Executive navigation and fail-closed role isolation', () => {
  it('returns Executive navigation for the executive role', () => {
    const nav = getNavigationConfigForRole('executive', false, 'firebase');
    expect(nav).toEqual(EXECUTIVE_NAVIGATION_CONFIG);
    expect(labelsFor('executive')).toContain('Field Assignments');
    expect(pathsFor('executive')).toEqual(['/executive/assignments']);
  });

  it('does not expose Super Admin or dispute administration to Executive', () => {
    const labels = labelsFor('executive');
    const paths = pathsFor('executive');
    expect(labels).not.toContain('Transaction Verification & Disputes');
    expect(labels).not.toContain('Provider Configuration');
    expect(paths.some((path) => path.includes('transaction-verification'))).toBe(
      false
    );
    expect(paths.some((path) => path.startsWith('/super-admin'))).toBe(false);
    expect(paths.some((path) => path.startsWith('/business-owner'))).toBe(false);
  });

  it('keeps authorized administrative dispute navigation for the three admin roles', () => {
    for (const role of ['super_admin', 'business_owner', 'business_admin'] as const) {
      expect(labelsFor(role)).toContain('Transaction Verification & Disputes');
    }
    expect(pathsFor('super_admin')).toContain(
      '/super-admin/operations/transaction-verification'
    );
    expect(pathsFor('business_owner')).toContain(
      '/business-owner/operations/transaction-verification'
    );
    expect(pathsFor('business_admin')).toContain(
      '/business-owner/operations/transaction-verification'
    );
  });

  it('fails closed for missing, auditor, agent and unsupported roles', () => {
    expect(getNavigationConfigForRole(undefined, false, 'firebase')).toEqual([]);
    expect(getNavigationConfigForRole(null, false, 'firebase')).toEqual([]);
    expect(getNavigationConfigForRole('auditor', false, 'firebase')).toEqual([]);
    expect(getNavigationConfigForRole('agent', false, 'firebase')).toEqual([]);
    expect(
      getNavigationConfigForRole('customer' as UserRole, false, 'firebase')
    ).toEqual([]);
    expect(
      getNavigationConfigForRole('unknown' as UserRole, true, 'firebase')
    ).toEqual([]);
  });

  it('does not restore Super Admin dispute navigation in production for unsupported roles', () => {
    expect(labelsFor('executive', true, 'firebase')).not.toContain(
      'Transaction Verification & Disputes'
    );
    expect(labelsFor(null, true, 'firebase')).toEqual([]);
    expect(labelsFor('auditor', true, 'firebase')).toEqual([]);
    expect(labelsFor('agent', true, null)).toEqual([]);
  });
});
