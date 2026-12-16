/**
 * Synchronous in-flight gate for Suspend / Reactivate confirms.
 * React pending state alone cannot block a second click in the same tick.
 */

export type StatusActionInFlightRef = { current: boolean };

/**
 * Attempt to enter the exclusive status-action critical section.
 * @return {boolean} True when this caller may proceed (first begin wins).
 */
export function tryBeginStatusActionInFlight(
  ref: StatusActionInFlightRef
): boolean {
  if (ref.current) return false;
  ref.current = true;
  return true;
}

/** Leave the exclusive status-action critical section. */
export function releaseStatusActionInFlight(
  ref: StatusActionInFlightRef
): void {
  ref.current = false;
}

/**
 * Run `action` at most once while the gate is held; release on settle.
 * A concurrent caller that loses tryBegin returns `undefined` without invoking action.
 */
export async function runExclusiveStatusAction<T>(
  ref: StatusActionInFlightRef,
  action: () => Promise<T>
): Promise<T | undefined> {
  if (!tryBeginStatusActionInFlight(ref)) {
    return undefined;
  }
  try {
    return await action();
  } finally {
    releaseStatusActionInFlight(ref);
  }
}
