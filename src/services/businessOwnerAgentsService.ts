import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessOwnerAgentsError,
  parseGetBusinessOwnerAgentResponse,
  parseListBusinessOwnerAgentsResponse,
} from '../auth/businessOwnerAgents';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerAgentsError,
  GetBusinessOwnerAgentResponse,
  ListBusinessOwnerAgentsInput,
  ListBusinessOwnerAgentsResponse,
  OwnerAgentAccountStatus,
} from '../types/businessOwnerAgents';
import {
  DEFAULT_OWNER_AGENTS_PAGE_SIZE,
  MAX_OWNER_AGENTS_PAGE_SIZE,
  OWNER_AGENT_ACCOUNT_STATUSES,
  OWNER_AGENT_PUBLIC_ID_PATTERN,
} from '../types/businessOwnerAgents';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent roster requires a live Business Owner session.',
    } satisfies BusinessOwnerAgentsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Owner to view Agents.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerAgentsError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_AGENTS_PAGE_SIZE, 1),
    MAX_OWNER_AGENTS_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: OwnerAgentAccountStatus | null | undefined
): OwnerAgentAccountStatus | null {
  if (status === null || status === undefined) return null;
  if (!(OWNER_AGENT_ACCOUNT_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be Active, Inactive, or Suspended.',
    } satisfies BusinessOwnerAgentsError;
  }
  return status;
}

/**
 * Business Owner: one page of `listBusinessOwnerAgents`.
 * Never sends businessId — scope is session-owned.
 */
export async function listBusinessOwnerAgentsPage(
  input?: ListBusinessOwnerAgentsInput
): Promise<ListBusinessOwnerAgentsResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerAgents'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerAgentsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerAgentsError(err);
  }
}

/** Business Owner: `getBusinessOwnerAgent` by publicAgentId only. */
export async function getBusinessOwnerAgent(
  publicAgentId: string
): Promise<GetBusinessOwnerAgentResponse> {
  try {
    await assertSignedInOwnerSession();
    const id = publicAgentId.trim();
    if (!OWNER_AGENT_PUBLIC_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'publicAgentId must be a TB-AGT-###### Agent staff id.',
      } satisfies BusinessOwnerAgentsError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerAgent'
    );
    const result = await callable({ publicAgentId: id });
    return parseGetBusinessOwnerAgentResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerAgentsError(err);
  }
}
