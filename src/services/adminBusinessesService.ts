import { httpsCallable } from 'firebase/functions';
import {
  isAdminBusinessListStatus,
  isAlreadyAtTargetStatusError,
  mapAdminBusinessesError,
  normalizeAdminBusinessStatusReason,
  parseGetAdminBusinessAgentResponse,
  parseGetAdminBusinessOwnerAccountResponse,
  parseGetAdminBusinessResponse,
  parseGetAdminBusinessWalletSummaryResponse,
  parseListAdminBusinessAgentsResponse,
  parseListAdminBusinessesResponse,
  parseListAdminBusinessStatusHistoryResponse,
  parseUpdateAdminBusinessStatusResponse,
  reconcileAdminBusinessStatusUpdate,
} from '../auth/adminBusinesses';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminBusinessListItem,
  AdminBusinessListStatus,
  AdminBusinessesError,
  AdminBusinessStatusActionResult,
  AdminMutableBusinessStatus,
  GetAdminBusinessAgentResponse,
  GetAdminBusinessOwnerAccountResponse,
  GetAdminBusinessResponse,
  GetAdminBusinessWalletSummaryResponse,
  ListAdminBusinessAgentsResponse,
  ListAdminBusinessesResponse,
  ListAdminBusinessStatusHistoryResponse,
  UpdateAdminBusinessStatusResponse,
} from '../types/adminBusinesses';
import {
  ADMIN_AGENT_ID_PATTERN,
  ADMIN_BUSINESS_ID_PATTERN,
  DEFAULT_ADMIN_BUSINESS_AGENTS_PAGE_SIZE,
  DEFAULT_ADMIN_BUSINESSES_PAGE_SIZE,
  DEFAULT_ADMIN_BUSINESS_STATUS_HISTORY_PAGE_SIZE,
  MAX_ADMIN_BUSINESS_AGENTS_PAGE_SIZE,
  MAX_ADMIN_BUSINESS_STATUS_HISTORY_PAGE_SIZE,
  MAX_ADMIN_BUSINESS_STATUS_REASON_LENGTH,
  MAX_ADMIN_BUSINESSES_PAGE_SIZE,
} from '../types/adminBusinesses';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Business Directory requires a live Super Admin session.',
    } satisfies AdminBusinessesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message: 'Sign in as a verified Firebase Super Admin to view businesses.',
      code: 'unauthenticated',
    } satisfies AdminBusinessesError;
  }
}

/**
 * Walks nextPageToken until exhausted. Use only when a displayed count
 * requires a complete directory result — not for table pagination.
 */
export async function listAllAdminBusinesses(input?: {
  pageSize?: number;
  status?: AdminBusinessListStatus | null;
}): Promise<AdminBusinessListItem[]> {
  const businesses: AdminBusinessListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listAdminBusinessesPage({
      pageSize: input?.pageSize ?? MAX_ADMIN_BUSINESSES_PAGE_SIZE,
      pageToken,
      status: input?.status,
    });
    businesses.push(...page.businesses);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return businesses;
}

/**
 * Super Admin: one page of `listAdminBusinesses`.
 * Supported filters: optional status Active | Suspended. Omit status for All.
 */
export async function listAdminBusinessesPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
  status?: AdminBusinessListStatus | null;
}): Promise<ListAdminBusinessesResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const pageSize = Math.min(
      Math.max(
        input?.pageSize ?? DEFAULT_ADMIN_BUSINESSES_PAGE_SIZE,
        1
      ),
      MAX_ADMIN_BUSINESSES_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { pageSize };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    if (input?.status) {
      if (!isAdminBusinessListStatus(input.status)) {
        throw {
          kind: 'invalid_argument',
          message: 'status must be Active when provided.',
        } satisfies AdminBusinessesError;
      }
      payload.status = input.status;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminBusinesses'
    );
    const result = await callable(payload);
    return parseListAdminBusinessesResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Super Admin: one Business for the details page (`getAdminBusiness`).
 * Validates the canonical TB-BIZ id before calling.
 */
export async function getAdminBusiness(
  businessId: string
): Promise<GetAdminBusinessResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const trimmed = businessId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(trimmed)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    const callable = httpsCallable(getFirebaseFunctions(), 'getAdminBusiness');
    const result = await callable({ businessId: trimmed });
    return parseGetAdminBusinessResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Super Admin: Suspend (Active → Suspended) or Reactivate (Suspended → Active).
 */
export async function updateAdminBusinessStatus(input: {
  businessId: string;
  status: AdminMutableBusinessStatus;
  expectedStatus: AdminMutableBusinessStatus;
  reason: string;
}): Promise<UpdateAdminBusinessStatusResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = input.businessId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    const reason = normalizeAdminBusinessStatusReason(input.reason);
    if (!reason) {
      throw {
        kind: 'invalid_argument',
        message: 'reason is required for the administrative audit trail.',
      } satisfies AdminBusinessesError;
    }
    if (reason.length > MAX_ADMIN_BUSINESS_STATUS_REASON_LENGTH) {
      throw {
        kind: 'invalid_argument',
        message: 'reason is too long.',
      } satisfies AdminBusinessesError;
    }
    if (input.status === input.expectedStatus) {
      throw {
        kind: 'invalid_argument',
        message: 'status and expectedStatus must differ for a status change.',
      } satisfies AdminBusinessesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'updateAdminBusinessStatus'
    );
    const result = await callable({
      businessId,
      status: input.status,
      expectedStatus: input.expectedStatus,
      reason,
    });
    return parseUpdateAdminBusinessStatusResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Status mutation with reread reconciliation for ambiguous network outcomes.
 * Does not blind-retry the write.
 */
export async function updateAdminBusinessStatusWithReconcile(input: {
  businessId: string;
  status: AdminMutableBusinessStatus;
  expectedStatus: AdminMutableBusinessStatus;
  reason: string;
}): Promise<AdminBusinessStatusActionResult> {
  try {
    const result = await updateAdminBusinessStatus(input);
    return {
      ok: true,
      updated: result.updated,
      business: result.business,
    };
  } catch (err) {
    const mapped = mapAdminBusinessesError(err);
    if (isAlreadyAtTargetStatusError(mapped)) {
      return { ok: false, error: mapped, needsRefresh: true };
    }
    if (mapped.kind !== 'ambiguous') {
      return { ok: false, error: mapped };
    }
    try {
      const reread = await getAdminBusiness(input.businessId);
      const outcome = reconcileAdminBusinessStatusUpdate(
        reread.business,
        input.status
      );
      if (outcome === 'applied') {
        return {
          ok: true,
          updated: false,
          business: reread.business,
          reconciled: true,
        };
      }
      return {
        ok: false,
        error: {
          ...mapped,
          message:
            outcome === 'unchanged'
              ? 'Status change was not confirmed. Refresh and try again if still needed.'
              : mapped.message,
        },
        needsRefresh: true,
      };
    } catch {
      return { ok: false, error: mapped, needsRefresh: true };
    }
  }
}

/**
 * Super Admin: paginated Suspend / Reactivate history for one Business.
 */
export async function listAdminBusinessStatusHistory(input: {
  businessId: string;
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListAdminBusinessStatusHistoryResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = input.businessId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    const pageSize = Math.min(
      Math.max(
        input.pageSize ?? DEFAULT_ADMIN_BUSINESS_STATUS_HISTORY_PAGE_SIZE,
        1
      ),
      MAX_ADMIN_BUSINESS_STATUS_HISTORY_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { businessId, pageSize };
    if (input.pageToken) payload.pageToken = input.pageToken;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminBusinessStatusHistory'
    );
    const result = await callable(payload);
    return parseListAdminBusinessStatusHistoryResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Super Admin: verified Owner Account & Access fields for one Business.
 */
export async function getAdminBusinessOwnerAccount(
  businessId: string
): Promise<GetAdminBusinessOwnerAccountResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const trimmed = businessId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(trimmed)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminBusinessOwnerAccount'
    );
    const result = await callable({ businessId: trimmed });
    return parseGetAdminBusinessOwnerAccountResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Super Admin: paginated Agent roster for one Business (Active or Suspended).
 */
export async function listAdminBusinessAgents(input: {
  businessId: string;
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListAdminBusinessAgentsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = input.businessId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    const pageSize = Math.min(
      Math.max(
        input.pageSize ?? DEFAULT_ADMIN_BUSINESS_AGENTS_PAGE_SIZE,
        1
      ),
      MAX_ADMIN_BUSINESS_AGENTS_PAGE_SIZE
    );
    const payload: Record<string, unknown> = { businessId, pageSize };
    if (input.pageToken) payload.pageToken = input.pageToken;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listAdminBusinessAgents'
    );
    const result = await callable(payload);
    return parseListAdminBusinessAgentsResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Super Admin: one Agent for View Agent Info (Active or Suspended Business).
 */
export async function getAdminBusinessAgent(input: {
  businessId: string;
  agentId: string;
}): Promise<GetAdminBusinessAgentResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const businessId = input.businessId.trim();
    const agentId = input.agentId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    if (!ADMIN_AGENT_ID_PATTERN.test(agentId)) {
      throw {
        kind: 'invalid_argument',
        message: 'agentId must be a canonical TB-AGT-###### id.',
      } satisfies AdminBusinessesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminBusinessAgent'
    );
    const result = await callable({ businessId, agentId });
    return parseGetAdminBusinessAgentResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}

/**
 * Super Admin: Shared Wallet summary for one Business (Active or Suspended).
 */
export async function getAdminBusinessWalletSummary(
  businessId: string
): Promise<GetAdminBusinessWalletSummaryResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const trimmed = businessId.trim();
    if (!ADMIN_BUSINESS_ID_PATTERN.test(trimmed)) {
      throw {
        kind: 'invalid_argument',
        message: 'businessId must be a canonical TB-BIZ-###### id.',
      } satisfies AdminBusinessesError;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminBusinessWalletSummary'
    );
    const result = await callable({ businessId: trimmed });
    return parseGetAdminBusinessWalletSummaryResponse(result.data);
  } catch (err) {
    throw mapAdminBusinessesError(err);
  }
}
