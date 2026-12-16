import { httpsCallable } from 'firebase/functions';
import {
  mapBusinessAdminAgentsError,
  parseGetBusinessAdminAgentResponse,
  parseListBusinessAdminAgentsResponse,
} from '../auth/businessAdminAgents';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessAdminAgentAccountStatus,
  BusinessAdminAgentsError,
  GetBusinessAdminAgentResponse,
  ListBusinessAdminAgentsInput,
  ListBusinessAdminAgentsResponse,
} from '../types/businessAdminAgents';
import {
  BA_AGENT_ACCOUNT_STATUSES,
  BA_AGENT_PUBLIC_ID_PATTERN,
  DEFAULT_BA_AGENTS_PAGE_SIZE,
  MAX_BA_AGENTS_PAGE_SIZE,
} from '../types/businessAdminAgents';

async function assertSignedInBusinessAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Agent roster requires a live Business Admin session.',
    } satisfies BusinessAdminAgentsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as an active Business Admin to view Agents.',
      code: 'unauthenticated',
    } satisfies BusinessAdminAgentsError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_BA_AGENTS_PAGE_SIZE, 1),
    MAX_BA_AGENTS_PAGE_SIZE
  );
}

function normalizeOptionalStatus(
  status: BusinessAdminAgentAccountStatus | null | undefined
): BusinessAdminAgentAccountStatus | null {
  if (status === null || status === undefined) return null;
  if (!(BA_AGENT_ACCOUNT_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message: 'status must be Active, Inactive, or Suspended.',
    } satisfies BusinessAdminAgentsError;
  }
  return status;
}

/**
 * Business Admin: one page of `listBusinessAdminAgents`.
 * Never sends businessId — scope is session-owned.
 * Never uses Owner/SA Agent callables.
 */
export async function listBusinessAdminAgentsPage(
  input?: ListBusinessAdminAgentsInput
): Promise<ListBusinessAdminAgentsResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const status = normalizeOptionalStatus(input?.status);
    if (status !== null) payload.status = status;
    if (input?.pageToken) payload.pageToken = input.pageToken;

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessAdminAgents'
    );
    const result = await callable(payload);
    return parseListBusinessAdminAgentsResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminAgentsError(err);
  }
}

/** Business Admin: `getBusinessAdminAgent` by publicAgentId only. */
export async function getBusinessAdminAgent(
  publicAgentId: string
): Promise<GetBusinessAdminAgentResponse> {
  try {
    await assertSignedInBusinessAdminSession();
    const id = publicAgentId.trim();
    if (!BA_AGENT_PUBLIC_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'publicAgentId must be a TB-AGT-###### Agent staff id.',
      } satisfies BusinessAdminAgentsError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessAdminAgent'
    );
    const result = await callable({ publicAgentId: id });
    return parseGetBusinessAdminAgentResponse(result.data);
  } catch (err) {
    throw mapBusinessAdminAgentsError(err);
  }
}
