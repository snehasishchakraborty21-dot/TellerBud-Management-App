import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCallable = vi.fn();
const mockHttpsCallable = vi.fn(
  (_functions: unknown, _name: string) => mockCallable
);
const mockCurrentUser = vi.fn(() => ({ uid: 'ba-auth-1' }));

vi.mock('firebase/functions', () => ({
  httpsCallable: (functions: unknown, name: string) =>
    mockHttpsCallable(functions, name),
}));

vi.mock('../lib/firebase', () => ({
  isFirebaseClientConfigured: () => true,
  getFirebaseFunctions: () => ({}),
  getFirebaseAuth: () => ({
    get currentUser() {
      return mockCurrentUser();
    },
  }),
}));

import { changeBusinessAdminPasscode } from './businessAdminChangePasscodeService';

describe('changeBusinessAdminPasscode', () => {
  beforeEach(() => {
    mockCallable.mockReset();
    mockHttpsCallable.mockClear();
    mockCurrentUser.mockReturnValue({ uid: 'ba-auth-1' });
  });

  it('calls only changeBusinessAdminPasscode with current and new passcodes', async () => {
    mockCallable.mockResolvedValue({ data: { passcodeChanged: true } });
    const result = await changeBusinessAdminPasscode({
      currentPasscode: '12345',
      newPasscode: '67890',
    });
    expect(mockHttpsCallable).toHaveBeenCalledWith(
      {},
      'changeBusinessAdminPasscode'
    );
    expect(mockCallable).toHaveBeenCalledWith({
      currentPasscode: '12345',
      newPasscode: '67890',
    });
    expect(result).toEqual({ passcodeChanged: true });
    expect(
      mockHttpsCallable.mock.calls.some((c) =>
        /resetBusinessAdmin|changeAgentPasscode|Agent/.test(String(c[1]))
      )
    ).toBe(false);
  });

  it('rejects 4-digit Agent-length and identical new passcodes', async () => {
    await expect(
      changeBusinessAdminPasscode({
        currentPasscode: '1234',
        newPasscode: '56789',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });

    await expect(
      changeBusinessAdminPasscode({
        currentPasscode: '12345',
        newPasscode: '12345',
      })
    ).rejects.toMatchObject({ kind: 'invalid_argument' });
    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('maps wrong current and lockout without leaking internals', async () => {
    mockCallable.mockRejectedValue({
      code: 'functions/permission-denied',
      message: 'Wrong current passcode',
    });
    await expect(
      changeBusinessAdminPasscode({
        currentPasscode: '12345',
        newPasscode: '67890',
      })
    ).rejects.toMatchObject({
      kind: 'wrong_current',
      message: expect.not.stringMatching(/hash|token|uid/i),
    });

    mockCallable.mockRejectedValue({
      code: 'functions/resource-exhausted',
      message: 'lockout',
    });
    await expect(
      changeBusinessAdminPasscode({
        currentPasscode: '12345',
        newPasscode: '67890',
      })
    ).rejects.toMatchObject({ kind: 'lockout' });
  });

  it('rejects success without passcodeChanged: true', async () => {
    mockCallable.mockResolvedValue({ data: { ok: true } });
    await expect(
      changeBusinessAdminPasscode({
        currentPasscode: '12345',
        newPasscode: '67890',
      })
    ).rejects.toMatchObject({ kind: 'service_unavailable' });
  });

  it('maps inactive session when Auth user is missing', async () => {
    mockCurrentUser.mockReturnValue(null as unknown as { uid: string });
    await expect(
      changeBusinessAdminPasscode({
        currentPasscode: '12345',
        newPasscode: '67890',
      })
    ).rejects.toMatchObject({ kind: 'inactive_session' });
  });
});
