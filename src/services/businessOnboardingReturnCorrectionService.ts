import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOnboardingReturnCorrectionError,
  normalizeCorrectionNotes,
  parseReturnBusinessOnboardingForCorrectionResponse,
} from '../auth/businessOnboardingReturnCorrection';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOnboardingReturnCorrectionError,
  ReturnBusinessOnboardingForCorrectionResponse,
} from '../types/businessOnboardingReturnCorrection';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Return for correction requires a live Super Admin session.',
    } satisfies BusinessOnboardingReturnCorrectionError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin before returning an application for correction.',
      code: 'unauthenticated',
    } satisfies BusinessOnboardingReturnCorrectionError;
  }
}

/**
 * Super Admin: `returnBusinessOnboardingForCorrection`.
 * Sends { applicationId, reason } (reason trimmed, 1–2000 chars).
 */
export async function returnBusinessOnboardingForCorrection(input: {
  applicationId: string;
  reason: string;
}): Promise<ReturnBusinessOnboardingForCorrectionResponse> {
  const applicationId = input.applicationId.trim();
  if (!applicationId) {
    throw {
      kind: 'invalid_argument',
      message: 'applicationId is required.',
    } satisfies BusinessOnboardingReturnCorrectionError;
  }

  const reason = normalizeCorrectionNotes(input.reason);

  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'returnBusinessOnboardingForCorrection'
    );
    const result = await callable({ applicationId, reason });
    return parseReturnBusinessOnboardingForCorrectionResponse(result.data);
  } catch (err) {
    throw mapBusinessOnboardingReturnCorrectionError(err);
  }
}
