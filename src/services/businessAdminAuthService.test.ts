import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockSignInWithCustomToken = vi.fn();
const mockSignOut = vi.fn();

vi.mock('firebase/functions', () => ({
  httpsCallable: () => mockCallable,
}));

vi.mock('firebase/auth', () => ({
  signInWithCustomToken: (...args: unknown[]) =>
    mockSignInWithCustomToken(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({ currentUser: null }),
}));

import {
  requestBusinessAdminCustomToken,
  signInBusinessAdminWithPasscode,
} from './businessAdminAuthService';

describe('businessAdminAuthService', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockSignInWithCustomToken.mockReset();
    mockSignOut.mockReset();
    mockSignOut.mockResolvedValue(undefined);
  });

  it('requests a custom token with phone and passcode only', async () => {
    mockCallable.mockResolvedValue({
      data: { customToken: 'tok_only_in_memory' },
    });

    const token = await requestBusinessAdminCustomToken(
      '+260971000001',
      '654321'
    );
    expect(token).toBe('tok_only_in_memory');
    expect(mockCallable).toHaveBeenCalledWith({
      phone: '+260971000001',
      passcode: '654321',
    });
    const payload = mockCallable.mock.calls[0][0] as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(['passcode', 'phone']);
    expect(payload).not.toHaveProperty('publicBusinessAdminId');
    expect(payload).not.toHaveProperty('staffId');
    expect(payload).not.toHaveProperty('businessId');
  });

  it('normalizes supported local Zambia phone forms before sign-in', async () => {
    mockCallable.mockResolvedValue({
      data: { customToken: 'tok_only_in_memory' },
    });

    await requestBusinessAdminCustomToken('0971000001', '654321');
    expect(mockCallable).toHaveBeenLastCalledWith({
      phone: '+260971000001',
      passcode: '654321',
    });

    await requestBusinessAdminCustomToken('260971000001', '654321');
    expect(mockCallable).toHaveBeenLastCalledWith({
      phone: '+260971000001',
      passcode: '654321',
    });

    await requestBusinessAdminCustomToken('00260 971-000-001', '654321');
    expect(mockCallable).toHaveBeenLastCalledWith({
      phone: '+260971000001',
      passcode: '654321',
    });
  });

  it('does not call signInBusinessAdmin for a Business Admin ID or invalid phone', async () => {
    await expect(
      requestBusinessAdminCustomToken('TB-BAD-000101', '654321')
    ).rejects.toMatchObject({
      kind: 'invalid_credentials',
      message: 'Invalid Business Admin phone or passcode.',
    });
    await expect(
      requestBusinessAdminCustomToken('971000001', '654321')
    ).rejects.toMatchObject({ kind: 'invalid_credentials' });
    expect(mockCallable).not.toHaveBeenCalled();
  });

  it('exchanges the custom token then loads getBusinessAdminSession', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: { customToken: 'tok_exchange' },
      })
      .mockResolvedValueOnce({
        data: {
          admin: {
            publicBusinessAdminId: 'TB-BAD-000101',
            fullName: 'Mwape Banda',
            email: 'ba@example.com',
            accountStatus: 'Active',
          },
          business: {
            businessId: 'TB-BIZ-009901',
            businessName: 'Live Agency',
          },
        },
      });
    mockSignInWithCustomToken.mockResolvedValue({
      user: { uid: 'firebase-ba-uid' },
    });

    const user = await signInBusinessAdminWithPasscode(
      '+260971000001',
      '654321'
    );

    expect(mockSignOut).toHaveBeenCalled();
    expect(mockSignInWithCustomToken).toHaveBeenCalled();
    expect(user).toMatchObject({
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-009901',
      businessAdminId: 'TB-BAD-000101',
      uid: 'firebase-ba-uid',
    });
    expect(user.role).not.toBe('business_owner');
    expect(user.role).not.toBe('super_admin');
  });

  it('clears any stale Firebase user before custom-token exchange', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: { customToken: 'tok_fresh' },
      })
      .mockResolvedValueOnce({
        data: {
          admin: {
            publicBusinessAdminId: 'TB-BAD-000101',
            fullName: 'Mwape Banda',
            email: 'ba@example.com',
            accountStatus: 'Active',
          },
          business: {
            businessId: 'TB-BIZ-009901',
            businessName: 'Live Agency',
          },
        },
      });
    mockSignInWithCustomToken.mockResolvedValue({
      user: { uid: 'firebase-ba-uid-2' },
    });
    mockSignOut.mockClear();

    await signInBusinessAdminWithPasscode('0971000001', '654321');

    expect(mockSignOut.mock.invocationCallOrder[0]).toBeLessThan(
      mockSignInWithCustomToken.mock.invocationCallOrder[0]
    );
  });

  it('maps a canonical displayName-only session after token exchange', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: { customToken: 'tok_exchange' },
      })
      .mockResolvedValueOnce({
        data: {
          staffId: 'TB-BAD-279101',
          publicBusinessAdminId: 'TB-BAD-279101',
          authUid: 'step27i9-business-admin',
          displayName: 'TEST BusinessAdmin',
          email: 'ba@example.com',
          role: 'business_admin',
          accountStatus: 'Active',
          businessId: 'TB-BIZ-279101',
          businessName: 'TEST Step27I9 Device Business',
          businessStatus: 'Active',
        },
      });
    mockSignInWithCustomToken.mockResolvedValue({
      user: { uid: 'firebase-ba-uid' },
    });

    const user = await signInBusinessAdminWithPasscode(
      '260971000001',
      '654321'
    );

    expect(user).toMatchObject({
      role: 'business_admin',
      authSource: 'firebase',
      businessId: 'TB-BIZ-279101',
      businessAdminId: 'TB-BAD-279101',
      fullName: 'TEST BusinessAdmin',
      uid: 'firebase-ba-uid',
    });
  });

  it('rejects a displayName-only session that is missing staffId', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: { customToken: 'tok_exchange' },
      })
      .mockResolvedValueOnce({
        data: {
          publicBusinessAdminId: 'TB-BAD-279101',
          displayName: 'TEST BusinessAdmin',
          email: 'ba@example.com',
          role: 'business_admin',
          accountStatus: 'Active',
          businessId: 'TB-BIZ-279101',
          businessName: 'TEST Step27I9 Device Business',
          businessStatus: 'Active',
        },
      });
    mockSignInWithCustomToken.mockResolvedValue({
      user: { uid: 'firebase-ba-uid' },
    });

    await expect(
      signInBusinessAdminWithPasscode('+260971000001', '654321')
    ).rejects.toMatchObject({
      kind: 'service_unavailable',
      message:
        'Business Admin session response was incomplete. Please try again shortly.',
    });
  });

  it('rejects revoked or inactive sessions after token exchange', async () => {
    mockCallable
      .mockResolvedValueOnce({
        data: { customToken: 'tok_exchange' },
      })
      .mockResolvedValueOnce({
        data: {
          admin: {
            publicBusinessAdminId: 'TB-BAD-000101',
            fullName: 'Mwape Banda',
            email: 'ba@example.com',
            accountStatus: 'Suspended',
          },
          business: {
            businessId: 'TB-BIZ-009901',
            businessName: 'Live Agency',
          },
        },
      });
    mockSignInWithCustomToken.mockResolvedValue({
      user: { uid: 'firebase-ba-uid' },
    });

    await expect(
      signInBusinessAdminWithPasscode('+260 971 000 001', '654321')
    ).rejects.toMatchObject({ kind: 'missing_access' });
  });
});
