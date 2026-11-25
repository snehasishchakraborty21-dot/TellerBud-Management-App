import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerPasscodeSetupError,
  parseCompleteBusinessOwnerPasscodeSetupResponse,
  validatePasscodeSetupForm,
} from '../auth/businessOwnerPasscodeSetup';
import {
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  CompleteBusinessOwnerPasscodeSetupRequest,
  CompleteBusinessOwnerPasscodeSetupResponse,
} from '../types/businessOwnerPasscodeSetup';

/**
 * Redeems a single-use Owner passcode setup link via
 * `completeBusinessOwnerPasscodeSetup` (us-central1).
 * Never logs or persists the token or passcode.
 */
export async function completeBusinessOwnerPasscodeSetup(input: {
  token: string;
  passcode: string;
  confirmPasscode: string;
}): Promise<CompleteBusinessOwnerPasscodeSetupResponse> {
  const validation = validatePasscodeSetupForm(input);
  if (validation.ok === false) {
    throw mapBusinessOwnerPasscodeSetupError({
      kind: 'validation',
      message: validation.message,
    });
  }

  if (!isFirebaseClientConfigured()) {
    throw mapBusinessOwnerPasscodeSetupError({
      kind: 'service_unavailable',
      message:
        'Passcode setup is temporarily unavailable. Please try again shortly.',
    });
  }

  const payload: CompleteBusinessOwnerPasscodeSetupRequest = {
    token: input.token.trim(),
    passcode: input.passcode,
    confirmPasscode: input.confirmPasscode,
  };

  try {
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'completeBusinessOwnerPasscodeSetup'
    );
    const result = await callable(payload);
    return parseCompleteBusinessOwnerPasscodeSetupResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerPasscodeSetupError(err);
  }
}
