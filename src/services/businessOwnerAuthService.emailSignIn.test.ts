import { beforeEach, describe, expect, it, vi } from 'vitest';

const httpsCallableMock = vi.fn();
const signInWithCustomTokenMock = vi.fn();

vi.mock('firebase/functions', () => ({
  httpsCallable: (...args: unknown[]) => httpsCallableMock(...args),
}));

vi.mock('firebase/auth', () => ({
  signInWithCustomToken: (...args: unknown[]) =>
    signInWithCustomTokenMock(...args),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({ region: 'us-central1' }),
  getFirebaseAuth: () => ({}),
}));

import {
  requestBusinessOwnerCustomToken,
  signInBusinessOwnerWithPasscode,
} from './businessOwnerAuthService';

describe('signInBusinessOwner email payload', () => {
  beforeEach(() => {
    httpsCallableMock.mockReset();
    signInWithCustomTokenMock.mockReset();
  });

  it('calls signInBusinessOwner with exactly { email, passcode }', async () => {
    const callable = vi.fn(async () => ({
      data: { customToken: 'tok_test' },
    }));
    httpsCallableMock.mockReturnValue(callable);

    await requestBusinessOwnerCustomToken('Owner@Example.com', '135791');

    expect(httpsCallableMock).toHaveBeenCalledWith(
      expect.anything(),
      'signInBusinessOwner'
    );
    expect(callable).toHaveBeenCalledWith({
      email: 'owner@example.com',
      passcode: '135791',
    });
    const firstCall = callable.mock.calls[0] as unknown as [
      Record<string, unknown>,
    ];
    const payload = firstCall[0];
    expect(Object.keys(payload).sort()).toEqual(['email', 'passcode']);
    expect(payload).not.toHaveProperty('businessOwnerId');
  });

  it('exchanges custom token then verifies getBusinessOwnerSession', async () => {
    const signInCallable = vi.fn(async () => ({
      data: { customToken: 'tok_test' },
    }));
    const sessionCallable = vi.fn(async () => ({
      data: {
        owner: {
          businessOwnerId: 'TB-BOO-000001',
          fullName: 'Ada Owner',
          email: 'owner@example.com',
          accountStatus: 'Active',
        },
        business: {
          businessId: 'TB-BIZ-000001',
          businessName: 'Ada Agency',
        },
      },
    }));
    httpsCallableMock
      .mockReturnValueOnce(signInCallable)
      .mockReturnValueOnce(sessionCallable);
    signInWithCustomTokenMock.mockResolvedValueOnce({
      user: { uid: 'firebase-uid-1' },
    });

    const user = await signInBusinessOwnerWithPasscode(
      'owner@example.com',
      '135791'
    );

    expect(signInWithCustomTokenMock).toHaveBeenCalledWith(
      expect.anything(),
      'tok_test'
    );
    expect(httpsCallableMock).toHaveBeenNthCalledWith(
      2,
      expect.anything(),
      'getBusinessOwnerSession'
    );
    expect(user).toMatchObject({
      role: 'business_owner',
      authSource: 'firebase',
      email: 'owner@example.com',
      businessOwnerId: 'TB-BOO-000001',
      uid: 'firebase-uid-1',
    });
  });
});
