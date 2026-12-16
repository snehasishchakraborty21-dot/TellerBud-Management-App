import { httpsCallable } from 'firebase/functions';
import {
  isValidBusinessAdminSelfServicePasscode,
  mapBusinessAdminChangePasscodeError,
  parseChangeBusinessAdminPasscodeResponse,
} from '../auth/businessAdminAuth';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminChangePasscodeError,
  ChangeBusinessAdminPasscodeInput,
  ChangeBusinessAdminPasscodeResponse,
} from '../types/businessAdminAuth';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Passcode change is temporarily unavailable. Please try again shortly.',
    } satisfies BusinessAdminChangePasscodeError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'inactive_session',
      message:
        'Your Business Admin session is no longer active. Sign in again.',
      code: 'unauthenticated',
    } satisfies BusinessAdminChangePasscodeError;
  }
}

/**
 * Business Admin self-service: `changeBusinessAdminPasscode` (us-central1).
 * Payload: { currentPasscode, newPasscode } only.
 * Never calls Owner reset or Agent changeAgentPasscode.
 * Never logs or persists passcodes.
 */
export async function changeBusinessAdminPasscode(
  input: ChangeBusinessAdminPasscodeInput
): Promise<ChangeBusinessAdminPasscodeResponse> {
  const currentPasscode = String(input.currentPasscode ?? '');
  const newPasscode = String(input.newPasscode ?? '');

  if (!isValidBusinessAdminSelfServicePasscode(currentPasscode)) {
    throw {
      kind: 'invalid_argument',
      message:
        'Current passcode must be 5–12 digits.',
    } satisfies BusinessAdminChangePasscodeError;
  }
  if (!isValidBusinessAdminSelfServicePasscode(newPasscode)) {
    throw {
      kind: 'invalid_argument',
      message: 'New passcode must be 5–12 digits.',
    } satisfies BusinessAdminChangePasscodeError;
  }
  if (newPasscode === currentPasscode) {
    throw {
      kind: 'invalid_argument',
      message: 'New passcode must be different from the current passcode.',
    } satisfies BusinessAdminChangePasscodeError;
  }

  try {
    await assertSignedInBusinessAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'changeBusinessAdminPasscode'
    );
    const result = await callable({
      currentPasscode,
      newPasscode,
    });
    return parseChangeBusinessAdminPasscodeResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminChangePasscodeError(err);
  }
}
