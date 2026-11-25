import { httpsCallable } from 'firebase/functions';
import {
  clampOnboardingExecutivesPageSize,
  formatOnboardingAppointmentWithApprovedOffset,
  mapBusinessOnboardingAssignError,
  parseAssignBusinessOnboardingExecutiveResponse,
  parseListBusinessOnboardingExecutivesResponse,
} from '../auth/businessOnboardingAssign';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AssignBusinessOnboardingExecutiveResponse,
  BusinessOnboardingAssignError,
  ListBusinessOnboardingExecutivesResponse,
} from '../types/businessOnboardingAssign';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Assignment requires a live Super Admin session.',
    } satisfies BusinessOnboardingAssignError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before assigning an Executive.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingAssignError;
  }
}

/**
 * Super Admin: `listBusinessOnboardingExecutives`.
 * Request: { pageSize?, pageToken? } — default pageSize 20, max 50.
 * Response: { executives: [{ executiveId, name }], nextPageToken }.
 */
export async function listBusinessOnboardingExecutives(input?: {
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListBusinessOnboardingExecutivesResponse> {
  const pageSize = clampOnboardingExecutivesPageSize(input?.pageSize);
  const payload: Record<string, unknown> = { pageSize };
  const token = input?.pageToken?.trim();
  if (token) {
    payload.pageToken = token;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOnboardingExecutives'
    );
    const result = await callable(payload);
    return parseListBusinessOnboardingExecutivesResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingAssignError(err);
  }
}

/**
 * Super Admin: `assignBusinessOnboardingExecutive`.
 * Sends { applicationId, executiveId, scheduledOnboardingDate, appointmentNotes? }.
 * Does not send executiveName — the backend resolves it from the roster.
 */
export async function assignBusinessOnboardingExecutive(input: {
  applicationId: string;
  executiveId: string;
  /** datetime-local wall clock; converted to Africa/Lusaka +02:00. */
  scheduledOnboardingLocal: string;
  appointmentNotes?: string;
}): Promise<AssignBusinessOnboardingExecutiveResponse> {
  const applicationId = input.applicationId.trim();
  const executiveId = input.executiveId.trim();
  if (!applicationId || !executiveId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId and executiveId are required.',
    } satisfies BusinessOnboardingAssignError;
  }

  const scheduledOnboardingDate = formatOnboardingAppointmentWithApprovedOffset(
    input.scheduledOnboardingLocal
  );

  const payload: Record<string, unknown> = {
    applicationId,
    executiveId,
    scheduledOnboardingDate,
  };
  const notes = input.appointmentNotes?.trim();
  if (notes) {
    payload.appointmentNotes = notes;
  }

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'assignBusinessOnboardingExecutive'
    );
    const result = await callable(payload);
    return parseAssignBusinessOnboardingExecutiveResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingAssignError(err);
  }
}
