import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminStaffError,
  parseProvisionBusinessAdminAgentAuthResponse,
} from '../auth/businessAdminStaff';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminStaffError,
  ProvisionBusinessAdminAgentAuthInput,
  ProvisionBusinessAdminAgentAuthResponse,
} from '../types/businessAdminStaff';
import { BA_AGENT_STAFF_ID_PATTERN } from '../types/businessAdminStaff';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent Auth provisioning requires a live Business Admin session.',
    } satisfies BusinessAdminStaffError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Admin to provision Agent Auth accounts.',
      code: 'unauthenticated',
    } satisfies BusinessAdminStaffError;
  }
}

/**
 * Business Admin: `provisionBusinessAdminAgentAuth` (us-central1).
 * Sends { staffId } only — never businessId, role, or passcode.
 * Treat `created: false` as success when Auth was already linked.
 * Callers must display publicAgentId only — never authUid.
 */
export async function provisionBusinessAdminAgentAuth(
  input: ProvisionBusinessAdminAgentAuthInput
): Promise<ProvisionBusinessAdminAgentAuthResponse> {
  const staffId = input.staffId.trim();
  if (!BA_AGENT_STAFF_ID_PATTERN.test(staffId)) {
    throw {
      kind: 'invalid_argument',
      message: 'staffId must be a canonical Agent Staff ID (TB-AGT-######).',
    } satisfies BusinessAdminStaffError;
  }

  try {
    await assertSignedInBusinessAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'provisionBusinessAdminAgentAuth'
    );
    const result = await callable({ staffId });
    return parseProvisionBusinessAdminAgentAuthResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminStaffError(err);
  }
}
