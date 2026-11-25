import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingRejectError,
  normalizeRejectionReason,
  parseRejectBusinessOnboardingApplicationResponse,
} from '../auth/businessOnboardingReject';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOnboardingRejectError,
  RejectBusinessOnboardingApplicationResponse,
} from '../types/businessOnboardingReject';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Rejection requires a live Super Admin session.',
    } satisfies BusinessOnboardingRejectError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before rejecting an application.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingRejectError;
  }
}

/**
 * Super Admin: `rejectBusinessOnboardingApplication`.
 * Sends { applicationId, reason } (reason trimmed, 1–2000 chars).
 */
export async function rejectBusinessOnboardingApplication(input: {
  applicationId: string;
  reason: string;
}): Promise<RejectBusinessOnboardingApplicationResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingRejectError;
  }

  const reason = normalizeRejectionReason(input.reason);

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'rejectBusinessOnboardingApplication'
    );
    const result = await callable({ applicationId, reason });
    return parseRejectBusinessOnboardingApplicationResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingRejectError(err);
  }
}
