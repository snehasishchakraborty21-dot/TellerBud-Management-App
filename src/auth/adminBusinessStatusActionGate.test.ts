import { describe, expect, it, vi } from 'vitest';
import {
  releaseStatusActionInFlight,
  runExclusiveStatusAction,
  tryBeginStatusActionInFlight,
} from './adminBusinessStatusActionGate';

describe('tryBeginStatusActionInFlight / releaseStatusActionInFlight', () => {
  it('allows only the first begin until release', () => {
    const ref = { current: false };
    expect(tryBeginStatusActionInFlight(ref)).toBe(true);
    expect(ref.current).toBe(true);
    expect(tryBeginStatusActionInFlight(ref)).toBe(false);
    expect(tryBeginStatusActionInFlight(ref)).toBe(false);
    releaseStatusActionInFlight(ref);
    expect(ref.current).toBe(false);
    expect(tryBeginStatusActionInFlight(ref)).toBe(true);
  });
});

describe('runExclusiveStatusAction (BusinessTable / Details confirm paths)', () => {
  it('invokes the status mutation exactly once under a rapid double begin', async () => {
    const ref = { current: false };
    let releaseHold!: () => void;
    const hold = new Promise<void>((resolve) => {
      releaseHold = resolve;
    });
    const updateAdminBusinessStatus = vi.fn(async () => {
      await hold;
      return { updated: true };
    });

    const first = runExclusiveStatusAction(ref, () =>
      updateAdminBusinessStatus()
    );
    const second = runExclusiveStatusAction(ref, () =>
      updateAdminBusinessStatus()
    );

    expect(updateAdminBusinessStatus).toHaveBeenCalledTimes(1);

    releaseHold();
    await expect(first).resolves.toEqual({ updated: true });
    await expect(second).resolves.toBeUndefined();
    expect(updateAdminBusinessStatus).toHaveBeenCalledTimes(1);
    expect(ref.current).toBe(false);
  });

  it('releases the gate after a successful Suspend/Reactivate-style result', async () => {
    const ref = { current: false };
    const updateAdminBusinessStatus = vi.fn(async () => ({
      ok: true as const,
      updated: true,
    }));

    const result = await runExclusiveStatusAction(ref, () =>
      updateAdminBusinessStatus()
    );
    expect(result).toEqual({ ok: true, updated: true });
    expect(ref.current).toBe(false);

    const again = await runExclusiveStatusAction(ref, () =>
      updateAdminBusinessStatus()
    );
    expect(again).toEqual({ ok: true, updated: true });
    expect(updateAdminBusinessStatus).toHaveBeenCalledTimes(2);
  });

  it('releases the gate after a failed status mutation', async () => {
    const ref = { current: false };
    const updateAdminBusinessStatus = vi.fn(async () => {
      throw new Error('emulator permission-denied');
    });

    await expect(
      runExclusiveStatusAction(ref, () => updateAdminBusinessStatus())
    ).rejects.toThrow(/permission-denied/);
    expect(ref.current).toBe(false);

    const recovered = await runExclusiveStatusAction(ref, async () => ({
      ok: false as const,
      error: { kind: 'failed_precondition' },
    }));
    expect(recovered).toEqual({
      ok: false,
      error: { kind: 'failed_precondition' },
    });
    expect(ref.current).toBe(false);
  });

  it('covers Suspend and Reactivate confirm entry points with one shared gate each', async () => {
    async function assertSingleMutation(
      label: 'suspend' | 'reactivate'
    ): Promise<void> {
      const ref = { current: false };
      let releaseHold!: () => void;
      const hold = new Promise<void>((resolve) => {
        releaseHold = resolve;
      });
      const updateAdminBusinessStatus = vi.fn(async () => {
        await hold;
        return { op: label, updated: true };
      });

      const first = runExclusiveStatusAction(ref, () =>
        updateAdminBusinessStatus()
      );
      const second = runExclusiveStatusAction(ref, () =>
        updateAdminBusinessStatus()
      );
      expect(updateAdminBusinessStatus).toHaveBeenCalledTimes(1);
      releaseHold();
      await expect(first).resolves.toEqual({ op: label, updated: true });
      await expect(second).resolves.toBeUndefined();
      expect(updateAdminBusinessStatus).toHaveBeenCalledTimes(1);
      expect(ref.current).toBe(false);
    }

    await assertSingleMutation('suspend');
    await assertSingleMutation('reactivate');
  });
});
