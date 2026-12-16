import { httpsCallable } from 'firebase/functions';
import {
  assertAdminAgentsBusinessId,
  assertAdminAgentsPublicAgentId,
  mapAdminAgentsError,
  parseGetAdminAgentResponse,
  parseListAdminAgentsResponse,
} from '../auth/adminAgents';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminAgentAccountStatus,
  AdminAgentsError,
  GetAdminAgentInput,
  GetAdminAgentResponse,
  ListAdminAgentsInput,
  ListAdminAgentsResponse,
} from '../types/adminAgents';
import {
  ADMIN_AGENT_ACCOUNT_STATUSES,
  DEFAULT_ADMIN_AGENTS_PAGE_SIZE,
  MAX_ADMIN_AGENTS_PAGE_SIZE,
} from '../types/adminAgents';

async function assertSignedInAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent roster requires a live Super Admin session.',
    } satisfies AdminAgentsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a Super Admin to view Agents for a selected Business.',
      code: 'unauthenticated',
    } satisfies AdminAgentsError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_AGENTS_PAGE_SIZE, 1),
    MAX_ADMIN_AGENTS_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: AdminAgentAccountStatus | null | undefined
): AdminAgentAccountStatus | null {
  if (status === null || status === undefined) return null;
  if (!(ADMIN_AGENT_ACCOUNT_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be Active, Inactive, or Suspended.',
    } satisfies AdminAgentsError;
  }
  return status;
}

/**
 * Super Admin: one page of `listAdminAgents` for an explicit businessId.
 * Never uses Owner listBusinessOwnerAgents.
 */
export async function listAdminAgentsPage(
  input: ListAdminAgentsInput
): Promise<ListAdminAgentsResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminAgentsBusinessId(input.businessId);
    const payload: Record<string, unknown> = {
      businessId,
      pageSize: clampPageSize(input.pageSize),
    };
    const status = normalizeOptionalStatus(input.status);
    if (status !== null) payload.status = status;
    if (input.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(getFirebaseFunctions(), 'listAdminAgents');
    const result = await callable(payload);
    return parseListAdminAgentsResponse(result.data);
  } catch (err) {
    throw mapAdminAgentsError(err);
  }
}

/**
 * Super Admin: `getAdminAgent` by businessId + publicAgentId.
 * Never uses Owner getBusinessOwnerAgent.
 */
export async function getAdminAgent(
  input: GetAdminAgentInput
): Promise<GetAdminAgentResponse> {
  try {
    await assertSignedInAdminSession();
    const businessId = assertAdminAgentsBusinessId(input.businessId);
    const publicAgentId = assertAdminAgentsPublicAgentId(input.publicAgentId);
    const callable = httpsCallable(getFirebaseFunctions(), 'getAdminAgent');
    const result = await callable({ businessId, publicAgentId });
    return parseGetAdminAgentResponse(result.data);
  } catch (err) {
    throw mapAdminAgentsError(err);
  }
}
