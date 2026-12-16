import { httpsCallable } from 'firebase/functions';
import {
  buildCreateBusinessAdminAgentStaffPayload,
  mapBusinessAdminStaffError,
  parseCreateBusinessAdminAgentStaffResponse,
} from '../auth/businessAdminStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminStaffError,
  CreateBusinessAdminAgentStaffInput,
  CreateBusinessAdminAgentStaffResponse,
} from '../types/businessAdminStaff';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Creating an Agent requires a live Business Admin session.',
    } satisfies BusinessAdminStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Admin to create an Agent.',
      code: 'unauthenticated',
    } satisfies BusinessAdminStaffError;
  }
}

/**
 * Business Admin: `createBusinessAdminAgentStaff` (us-central1).
 * Role is server-fixed to agent. Never sends businessId/role/status/assignment/
 * Auth UID. Never uses Owner createBusinessStaff. Passcode must not be logged
 * or persisted by callers after the call.
 */
export async function createBusinessAdminAgentStaff(
  input: CreateBusinessAdminAgentStaffInput
): Promise<CreateBusinessAdminAgentStaffResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload = buildCreateBusinessAdminAgentStaffPayload(input);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'createBusinessAdminAgentStaff'
    );
    const result = await callable(payload);
    return parseCreateBusinessAdminAgentStaffResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}
