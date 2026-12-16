import { beforeEach, describe, expect, it, vi } from 'vitest';

const callableMock = vi.fn();
const httpsCallableMock = vi.fn(
  (_functions: unknown, _name: string) => callableMock
);
const currentUserRef = { current: { uid: 'sa-uid' } as { uid: string } | null };

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    httpsCallableMock(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseAuth: () => ({
    get currentUser() {
      return currentUserRef.current;
    },
  }),
  getFirebaseFunctions: () => ({}),
}));

describe('withdrawBusinessOnboardingApplication service', () => {
  beforeEach(() => {
    callableMock.mockReset();
    httpsCallableMock.mockClear();
    currentUserRef.current = { uid: 'sa-uid' };
  });

  it('sends only { applicationId, reason } to the us-central1 callable', async () => {
    callableMock.mockResolvedValueOnce({
      data: {
        applicationId: 'app_1',
        status: 'Withdrawn',
        withdrawalReason: 'Closed by SA',
        created: true,
      },
    });

    const { withdrawBusinessOnboardingApplication } = await import(
      './businessOnboardingWithdrawService'
    );

    const result = await withdrawBusinessOnboardingApplication({
      applicationId: '  app_1  ',
      reason: '  Closed by SA  ',
    });

    expect(httpsCallableMock).toHaveBeenCalledWith(
      expect.anything(),
      'withdrawBusinessOnboardingApplication'
    );
    expect(callableMock).toHaveBeenCalledWith({
      applicationId: 'app_1',
      reason: 'Closed by SA',
    });
    expect(result).toEqual({
      applicationId: 'app_1',
      status: 'Withdrawn',
      withdrawalReason: 'Closed by SA',
      created: true,
    });
  });

  it('rejects when there is no signed-in session', async () => {
    currentUserRef.current = null;
    const { withdrawBusinessOnboardingApplication } = await import(
      './businessOnboardingWithdrawService'
    );

    await expect(
      withdrawBusinessOnboardingApplication({
        applicationId: 'app_1',
        reason: 'Closed',
      })
    ).rejects.toMatchObject({ kind: 'unauthenticated' });
  });
});
