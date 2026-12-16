import { httpsCallable } from 'firebase/functions';
import {
  buildEditableDraftPatch,
  clampMyAssignmentsPageSize,
  isExecutiveRoleClaim,
  mapBusinessOnboardingExecutiveError,
  parseGetBusinessOnboardingDraftResponse,
  parseGetBusinessOnboardingExecutiveAssignmentResponse,
  parseListMyBusinessOnboardingAssignmentsResponse,
  parseSaveBusinessOnboardingDraftResponse,
  parseSubmitBusinessOnboardingForActivationResponse,
} from '../auth/businessOnboardingExecutive';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { DigitalOnboardingDraft } from '../types/businessOnboarding';
import type {
  BusinessOnboardingExecutiveError,
  GetBusinessOnboardingDraftResponse,
  GetBusinessOnboardingExecutiveAssignmentResponse,
  ListMyBusinessOnboardingAssignmentsResponse,
  SaveBusinessOnboardingDraftResponse,
  SubmitBusinessOnboardingForActivationResponse,
} from '../types/businessOnboardingExecutive';
import { DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE } from '../types/businessOnboardingExecutive';

async function assertSignedInExecutiveSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Executive tablet actions require a live Executive session.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a Firebase Executive before opening this tablet assignment.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingExecutiveError;
  }
  const token = await user.getIdTokenResult(true);
  if (!isExecutiveRoleClaim(token.claims as Record<string, unknown>)) {
    throw {
      kind: 'permission',
      message:
        'Executive sign-in is required (tellerbudRole: executive). Super Admin sessions cannot call Executive tablet APIs.',
      code: 'permission-denied',
    } satisfies BusinessOnboardingExecutiveError;
  }
}

/** True when the current Firebase user has the Executive custom claim. */
export async function hasAuthenticatedExecutiveSession(): Promise<boolean> {
  if (!isFirebaseClientConfigured()) return false;
  const user = getFirebaseAuth().currentUser;
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult(true);
    return isExecutiveRoleClaim(token.claims as Record<string, unknown>);
  } catch {
    return false;
  }
}

/**
 * Executive: `listMyBusinessOnboardingAssignments`.
 * Request: { pageSize?, pageToken? } — default pageSize 20.
 * Response: { assignments, nextPageToken }.
 */
export async function listMyBusinessOnboardingAssignments(input?: {
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListMyBusinessOnboardingAssignmentsResponse> {
  const pageSize = clampMyAssignmentsPageSize(
    input?.pageSize ?? DEFAULT_MY_ASSIGNMENTS_PAGE_SIZE
  );
  const payload: Record<string, unknown> = { pageSize };
  const token = input?.pageToken?.trim();
  if (token) {
    payload.pageToken = token;
  }

  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listMyBusinessOnboardingAssignments'
    );
    const result = await callable(payload);
    return parseListMyBusinessOnboardingAssignmentsResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingExecutiveError(err);
  }
}

/**
 * Executive: `getBusinessOnboardingExecutiveAssignment` — { applicationId }.
 * Response includes correctionNotes, businessId, and websiteData (Step 1 prefill).
 */
export async function getBusinessOnboardingExecutiveAssignment(
  applicationId: string
): Promise<GetBusinessOnboardingExecutiveAssignmentResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingExecutiveAssignment'
    );
    const result = await callable({ applicationId: id });
    return parseGetBusinessOnboardingExecutiveAssignmentResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingExecutiveError(err);
  }
}

/**
 * Executive: `getBusinessOnboardingDraft` — { applicationId }.
 * Requires editable application status. Draft has text fields only (no evidence).
 */
export async function getBusinessOnboardingDraft(
  applicationId: string
): Promise<GetBusinessOnboardingDraftResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOnboardingDraft'
    );
    const result = await callable({ applicationId: id });
    return parseGetBusinessOnboardingDraftResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingExecutiveError(err);
  }
}

/**
 * Executive: `saveBusinessOnboardingDraft` with optimistic revision.
 * Request: { applicationId, expectedRevision, draftPatch }.
 */
export async function saveBusinessOnboardingDraft(input: {
  applicationId: string;
  expectedRevision: number;
  draft: DigitalOnboardingDraft;
}): Promise<SaveBusinessOnboardingDraftResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'saveBusinessOnboardingDraft'
    );
    const result = await callable({
      applicationId,
      expectedRevision: input.expectedRevision,
      draftPatch: buildEditableDraftPatch(input.draft),
    });
    return parseSaveBusinessOnboardingDraftResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingExecutiveError(err);
  }
}

/**
 * Executive: `submitBusinessOnboardingForActivation` — { applicationId }.
 * Supports resubmit from Returned for Correction.
 */
export async function submitBusinessOnboardingForActivation(
  applicationId: string
): Promise<SubmitBusinessOnboardingForActivationResponse> {
  const id = applicationId.trim();
  if (!id) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingExecutiveError;
  }
  try {
    await assertSignedInExecutiveSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'submitBusinessOnboardingForActivation'
    );
    const result = await callable({ applicationId: id });
    return parseSubmitBusinessOnboardingForActivationResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingExecutiveError(err);
  }
}
