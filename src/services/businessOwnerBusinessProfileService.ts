import { httpsCallable } from 'firebase/functions';
import {
  isAmbiguousOwnerProfileNetworkError,
  mapBusinessOwnerBusinessProfileError,
  parseGetBusinessOwnerBusinessProfileResponse,
  parseUpdateBusinessOwnerBusinessProfileResponse,
  reconcileOwnerProfileUpdate,
} from '../auth/businessOwnerBusinessProfile';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerBusinessProfileError,
  BusinessOwnerBusinessProfileView,
  GetBusinessOwnerBusinessProfileResponse,
  OwnerProfileChanges,
  UpdateBusinessOwnerBusinessProfileInput,
  UpdateBusinessOwnerBusinessProfileResponse,
} from '../types/businessOwnerBusinessProfile';
import { OWNER_PROFILE_EDITABLE_FIELDS } from '../types/businessOwnerBusinessProfile';

async function assertSignedInBusinessOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Business Profile requires a live Business Owner session.',
    } satisfies BusinessOwnerBusinessProfileError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to manage Business Profile.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerBusinessProfileError;
  }
}

function assertValidUpdateInput(
  input: UpdateBusinessOwnerBusinessProfileInput
): void {
  if (
    typeof input.expectedRevision !== 'number' ||
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedRevision must be a non-negative integer from the loaded profile.',
    } satisfies BusinessOwnerBusinessProfileError;
  }

  const changes = input.changes;
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    throw {
      kind: 'invalid_argument',
      message: 'changes must be an object of allowlisted profile fields.',
    } satisfies BusinessOwnerBusinessProfileError;
  }

  const keys = Object.keys(changes);
  if (keys.length === 0) {
    throw {
      kind: 'invalid_argument',
      message: 'No profile changes to save.',
    } satisfies BusinessOwnerBusinessProfileError;
  }

  const allow = new Set<string>(OWNER_PROFILE_EDITABLE_FIELDS);
  for (const key of keys) {
    if (!allow.has(key)) {
      throw {
        kind: 'invalid_argument',
        message: `Field "${key}" is not editable on Business Profile.`,
      } satisfies BusinessOwnerBusinessProfileError;
    }
    const value = changes[key as keyof OwnerProfileChanges];
    if (value !== null && typeof value !== 'string') {
      throw {
        kind: 'invalid_argument',
        message: `Field "${key}" must be a string or null.`,
      } satisfies BusinessOwnerBusinessProfileError;
    }
  }
}

/**
 * Business Owner: `getBusinessOwnerBusinessProfile` with empty payload.
 * Never uses BA profile, Super Admin getAdminBusiness, or mockAdminService.
 */
export async function getBusinessOwnerBusinessProfile(): Promise<GetBusinessOwnerBusinessProfileResponse> {
  try {
    await assertSignedInBusinessOwnerSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerBusinessProfile'
    );
    const result = await callable({});
    return parseGetBusinessOwnerBusinessProfileResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerBusinessProfileError(err);
  }
}

/**
 * Business Owner: `updateBusinessOwnerBusinessProfile({ expectedRevision, changes })`.
 * Never calls mockAdminService.updateBusinessProfile or BA/SA profile writers.
 */
export async function updateBusinessOwnerBusinessProfile(
  input: UpdateBusinessOwnerBusinessProfileInput
): Promise<UpdateBusinessOwnerBusinessProfileResponse> {
  try {
    await assertSignedInBusinessOwnerSession();
    assertValidUpdateInput(input);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateBusinessOwnerBusinessProfile'
    );
    const result = await callable({
      expectedRevision: input.expectedRevision,
      changes: input.changes,
    });
    return parseUpdateBusinessOwnerBusinessProfileResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerBusinessProfileError(err);
  }
}

export type OwnerProfileUpdateOutcome =
  | {
      kind: 'updated';
      profile: BusinessOwnerBusinessProfileView;
    }
  | {
      kind: 'aborted';
      error: BusinessOwnerBusinessProfileError;
      latest: BusinessOwnerBusinessProfileView | null;
    }
  | {
      kind: 'unconfirmed';
      error: BusinessOwnerBusinessProfileError;
      latest: BusinessOwnerBusinessProfileView | null;
    }
  | {
      kind: 'error';
      error: BusinessOwnerBusinessProfileError;
      latest: BusinessOwnerBusinessProfileView | null;
    };

/**
 * Update with stale-revision and ambiguous-network handling.
 * Ambiguous failures reread getBusinessOwnerBusinessProfile and compare
 * revision + intended changed fields before claiming success.
 */
export async function updateBusinessOwnerBusinessProfileWithReconcile(
  input: UpdateBusinessOwnerBusinessProfileInput,
  previous: BusinessOwnerBusinessProfileView
): Promise<OwnerProfileUpdateOutcome> {
  try {
    const res = await updateBusinessOwnerBusinessProfile(input);
    return { kind: 'updated', profile: res.profile };
  } catch (err) {
    const mapped = mapBusinessOwnerBusinessProfileError(err);

    if (mapped.kind === 'aborted') {
      let latest: BusinessOwnerBusinessProfileView | null = null;
      try {
        latest = (await getBusinessOwnerBusinessProfile()).profile;
      } catch {
        latest = null;
      }
      return { kind: 'aborted', error: mapped, latest };
    }

    if (isAmbiguousOwnerProfileNetworkError(mapped)) {
      let latest: BusinessOwnerBusinessProfileView | null = null;
      try {
        latest = (await getBusinessOwnerBusinessProfile()).profile;
      } catch {
        latest = null;
      }
      if (
        latest &&
        reconcileOwnerProfileUpdate(previous, latest, input.changes)
      ) {
        return { kind: 'updated', profile: latest };
      }
      return {
        kind: 'unconfirmed',
        error: {
          kind: mapped.kind,
          code: mapped.code,
          message:
            'The save result could not be confirmed. Refresh and review the current saved values before saving again to avoid a duplicate write.',
        },
        latest,
      };
    }

    return { kind: 'error', error: mapped, latest: null };
  }
}
