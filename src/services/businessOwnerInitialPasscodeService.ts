import { httpsCallable } from 'firebase/functions';
import {
  buildIssueBusinessOwnerInitialPasscodePayload,
  mapBusinessOwnerInitialPasscodeError,
  parseIssueBusinessOwnerInitialPasscodeResponse,
} from '../auth/businessOwnerInitialPasscode';
import {
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type { IssueBusinessOwnerInitialPasscodeResponse } from '../types/businessOwnerInitialPasscode';

/**
 * Super Admin: `issueBusinessOwnerInitialPasscode` (us-central1).
 * Sends only { businessOwnerId, passcode, confirmPasscode }.
 * Never logs or returns plaintext passcode from the response.
 */
export async function issueBusinessOwnerInitialPasscode(input: {
  businessOwnerId: string;
  passcode: string;
  confirmPasscode: string;
}): Promise<IssueBusinessOwnerInitialPasscodeResponse> {
  if (!isFirebaseClientConfigured()) {
    throw mapBusinessOwnerInitialPasscodeError({
      kind: 'service_unavailable',
      message:
        'Passcode issuance is unavailable until Firebase client configuration is set.',
    });
  }

  const payload = buildIssueBusinessOwnerInitialPasscodePayload(input);

  try {
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'issueBusinessOwnerInitialPasscode'
    );
    const result = await callable(payload);
    return parseIssueBusinessOwnerInitialPasscodeResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerInitialPasscodeError(err);
  }
}
