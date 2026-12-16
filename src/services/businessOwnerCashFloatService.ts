import { httpsCallable } from 'firebase/functions';
import {
  isAmbiguousOwnerCashFloatNetworkError,
  mapBusinessOwnerCashFloatError,
  parseDecideBusinessOwnerCashFloatRequestResponse,
  parseGetBusinessOwnerCashFloatRequestResponse,
  parseListBusinessOwnerCashFloatRequestsResponse,
  parseReportBusinessOwnerCashFloatFulfilmentResponse,
  reconcileOwnerCashFloatDecision,
  reconcileOwnerCashFloatFulfilment,
  validateOwnerCashFloatManualReference,
  validateOwnerCashFloatRejectionReason,
} from '../auth/businessOwnerCashFloat';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessOwnerCashFloatError,
  DecideBusinessOwnerCashFloatRequestResponse,
  GetBusinessOwnerCashFloatRequestResponse,
  ListBusinessOwnerCashFloatRequestsResponse,
  OwnerCashFloatRequestListItem,
  ReportBusinessOwnerCashFloatFulfilmentResponse,
} from '../types/businessOwnerCashFloat';
import {
  DEFAULT_OWNER_CASH_FLOAT_PAGE_SIZE,
  MAX_OWNER_CASH_FLOAT_PAGE_SIZE,
  OWNER_CASH_FLOAT_REQUEST_ID_PATTERN,
  OWNER_CASH_FLOAT_STATUS_APPROVED,
  OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED,
  OWNER_CASH_FLOAT_STATUS_REJECTED,
} from '../types/businessOwnerCashFloat';

async function assertSignedInOwnerSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash / Float review requires a live Business Owner session.',
    } satisfies BusinessOwnerCashFloatError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as an active Business Owner to review Cash / Float requests.',
      code: 'unauthenticated',
    } satisfies BusinessOwnerCashFloatError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_OWNER_CASH_FLOAT_PAGE_SIZE, 1),
    MAX_OWNER_CASH_FLOAT_PAGE_SIZE
  );
}

function assertRequestId(requestId: string): string {
  const trimmed = requestId.trim();
  if (!trimmed || !OWNER_CASH_FLOAT_REQUEST_ID_PATTERN.test(trimmed)) {
    throw {
      kind: 'invalid_argument',
      message: 'requestId format is invalid.',
    } satisfies BusinessOwnerCashFloatError;
  }
  return trimmed;
}

/** Business Owner: one page of `listBusinessOwnerCashFloatRequests`. */
export async function listBusinessOwnerCashFloatRequestsPage(input?: {
  pageSize?: number;
  pageToken?: string | null;
}): Promise<ListBusinessOwnerCashFloatRequestsResponse> {
  try {
    await assertSignedInOwnerSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    if (input?.pageToken) payload.pageToken = input.pageToken;
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'listBusinessOwnerCashFloatRequests'
    );
    const result = await callable(payload);
    return parseListBusinessOwnerCashFloatRequestsResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashFloatError(err);
  }
}

/**
 * Walks nextPageToken so client filters/summary cover requests beyond page 1.
 */
export async function listAllBusinessOwnerCashFloatRequests(input?: {
  pageSize?: number;
}): Promise<OwnerCashFloatRequestListItem[]> {
  const requests: OwnerCashFloatRequestListItem[] = [];
  let pageToken: string | null = null;
  do {
    const page = await listBusinessOwnerCashFloatRequestsPage({
      pageSize: input?.pageSize ?? MAX_OWNER_CASH_FLOAT_PAGE_SIZE,
      pageToken,
    });
    requests.push(...page.requests);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return requests;
}

/** Business Owner: `getBusinessOwnerCashFloatRequest`. */
export async function getBusinessOwnerCashFloatRequest(
  requestId: string
): Promise<GetBusinessOwnerCashFloatRequestResponse> {
  try {
    await assertSignedInOwnerSession();
    const id = assertRequestId(requestId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessOwnerCashFloatRequest'
    );
    const result = await callable({ requestId: id });
    return parseGetBusinessOwnerCashFloatRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashFloatError(err);
  }
}

/** Business Owner: `approveBusinessOwnerCashFloatRequest` (decision only). */
export async function approveBusinessOwnerCashFloatRequest(
  requestId: string
): Promise<DecideBusinessOwnerCashFloatRequestResponse> {
  try {
    await assertSignedInOwnerSession();
    const id = assertRequestId(requestId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'approveBusinessOwnerCashFloatRequest'
    );
    const result = await callable({ requestId: id });
    return parseDecideBusinessOwnerCashFloatRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashFloatError(err);
  }
}

/**
 * Business Owner: `rejectBusinessOwnerCashFloatRequest`.
 * Reason is trimmed before send; must be 1–2000 characters.
 */
export async function rejectBusinessOwnerCashFloatRequest(
  requestId: string,
  reason: string
): Promise<DecideBusinessOwnerCashFloatRequestResponse> {
  const validationError = validateOwnerCashFloatRejectionReason(reason);
  if (validationError) {
    throw {
      kind: 'invalid_argument',
      message: validationError,
    } satisfies BusinessOwnerCashFloatError;
  }
  try {
    await assertSignedInOwnerSession();
    const id = assertRequestId(requestId);
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'rejectBusinessOwnerCashFloatRequest'
    );
    const result = await callable({
      requestId: id,
      reason: reason.trim(),
    });
    return parseDecideBusinessOwnerCashFloatRequestResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashFloatError(err);
  }
}

/**
 * Business Owner: `reportBusinessOwnerCashFloatFulfilment`.
 * Sends only requestId, deliveredFullAmount:true, and optional trimmed
 * manualReference (≤128). Does not send amount, vendor, booth, or recipient.
 */
export async function reportBusinessOwnerCashFloatFulfilment(
  requestId: string,
  input?: { manualReference?: string | null }
): Promise<ReportBusinessOwnerCashFloatFulfilmentResponse> {
  const refCheck = validateOwnerCashFloatManualReference(
    input?.manualReference
  );
  if ('error' in refCheck) {
    throw {
      kind: 'invalid_argument',
      message: refCheck.error,
    } satisfies BusinessOwnerCashFloatError;
  }
  try {
    await assertSignedInOwnerSession();
    const id = assertRequestId(requestId);
    const payload: Record<string, unknown> = {
      requestId: id,
      deliveredFullAmount: true,
    };
    if (refCheck.value !== null) {
      payload.manualReference = refCheck.value;
    }
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'reportBusinessOwnerCashFloatFulfilment'
    );
    const result = await callable(payload);
    return parseReportBusinessOwnerCashFloatFulfilmentResponse(result.data);
  } catch (err) {
    throw mapBusinessOwnerCashFloatError(err);
  }
}

export type OwnerCashFloatDecideOutcome =
  | {
      kind: 'decided';
      decision: DecideBusinessOwnerCashFloatRequestResponse;
      /** Fresh detail after decision (preferred for UI refresh). */
      request: OwnerCashFloatRequestListItem | null;
    }
  | {
      kind: 'reconciled';
      request: OwnerCashFloatRequestListItem;
    }
  | {
      kind: 'conflict';
      error: BusinessOwnerCashFloatError;
      request: OwnerCashFloatRequestListItem | null;
    }
  | {
      kind: 'error';
      error: BusinessOwnerCashFloatError;
      request: OwnerCashFloatRequestListItem | null;
    };

export type OwnerCashFloatFulfilOutcome =
  | {
      kind: 'reported';
      report: ReportBusinessOwnerCashFloatFulfilmentResponse;
      request: OwnerCashFloatRequestListItem | null;
    }
  | {
      kind: 'reconciled';
      request: OwnerCashFloatRequestListItem;
    }
  | {
      kind: 'conflict';
      error: BusinessOwnerCashFloatError;
      request: OwnerCashFloatRequestListItem | null;
    }
  | {
      kind: 'error';
      error: BusinessOwnerCashFloatError;
      request: OwnerCashFloatRequestListItem | null;
    };

/**
 * Approve with ambiguous-network reconciliation.
 * Never treats a button press alone as success.
 */
export async function approveBusinessOwnerCashFloatRequestWithReconcile(
  requestId: string
): Promise<OwnerCashFloatDecideOutcome> {
  try {
    const decision = await approveBusinessOwnerCashFloatRequest(requestId);
    let request: OwnerCashFloatRequestListItem | null = null;
    try {
      request = (await getBusinessOwnerCashFloatRequest(requestId)).request;
    } catch {
      request = null;
    }
    return { kind: 'decided', decision, request };
  } catch (err) {
    const mapped = mapBusinessOwnerCashFloatError(err);
    return reconcileAfterAmbiguousOrConflict(requestId, mapped, {
      status: OWNER_CASH_FLOAT_STATUS_APPROVED,
    });
  }
}

/**
 * Reject with ambiguous-network reconciliation.
 */
export async function rejectBusinessOwnerCashFloatRequestWithReconcile(
  requestId: string,
  reason: string
): Promise<OwnerCashFloatDecideOutcome> {
  const trimmed = reason.trim();
  try {
    const decision = await rejectBusinessOwnerCashFloatRequest(
      requestId,
      trimmed
    );
    let request: OwnerCashFloatRequestListItem | null = null;
    try {
      request = (await getBusinessOwnerCashFloatRequest(requestId)).request;
    } catch {
      request = null;
    }
    return { kind: 'decided', decision, request };
  } catch (err) {
    const mapped = mapBusinessOwnerCashFloatError(err);
    return reconcileAfterAmbiguousOrConflict(requestId, mapped, {
      status: OWNER_CASH_FLOAT_STATUS_REJECTED,
      rejectionReason: trimmed,
    });
  }
}

/**
 * Report Owner fulfilment with ambiguous-network reconciliation.
 * Shows owner_fulfilled only after Firebase confirms (or identical retry /
 * successful reconcile). created:false is success without a false write.
 */
export async function reportBusinessOwnerCashFloatFulfilmentWithReconcile(
  requestId: string,
  input?: { manualReference?: string | null }
): Promise<OwnerCashFloatFulfilOutcome> {
  const refCheck = validateOwnerCashFloatManualReference(
    input?.manualReference
  );
  if ('error' in refCheck) {
    return {
      kind: 'error',
      error: {
        kind: 'invalid_argument',
        message: refCheck.error,
      },
      request: null,
    };
  }
  const expectedRef = refCheck.value;

  try {
    const report = await reportBusinessOwnerCashFloatFulfilment(requestId, {
      manualReference: expectedRef,
    });
    if (report.status !== OWNER_CASH_FLOAT_STATUS_OWNER_FULFILLED) {
      return {
        kind: 'error',
        error: {
          kind: 'service_unavailable',
          message: 'Cash / Float fulfilment response was incomplete.',
        },
        request: null,
      };
    }
    let request: OwnerCashFloatRequestListItem | null = null;
    try {
      request = (await getBusinessOwnerCashFloatRequest(requestId)).request;
    } catch {
      request = null;
    }
    return { kind: 'reported', report, request };
  } catch (err) {
    const mapped = mapBusinessOwnerCashFloatError(err);
    return reconcileAfterAmbiguousFulfilment(requestId, mapped, expectedRef);
  }
}

async function reconcileAfterAmbiguousOrConflict(
  requestId: string,
  mapped: BusinessOwnerCashFloatError,
  expected: {
    status:
      | typeof OWNER_CASH_FLOAT_STATUS_APPROVED
      | typeof OWNER_CASH_FLOAT_STATUS_REJECTED;
    rejectionReason?: string | null;
  }
): Promise<OwnerCashFloatDecideOutcome> {
  if (
    mapped.kind === 'conflicting_decision' ||
    mapped.kind === 'not_pending_review' ||
    mapped.kind === 'failed_precondition'
  ) {
    let request: OwnerCashFloatRequestListItem | null = null;
    try {
      request = (await getBusinessOwnerCashFloatRequest(requestId)).request;
    } catch {
      request = null;
    }
    return { kind: 'conflict', error: mapped, request };
  }

  if (!isAmbiguousOwnerCashFloatNetworkError(mapped)) {
    return { kind: 'error', error: mapped, request: null };
  }

  try {
    const { request } = await getBusinessOwnerCashFloatRequest(requestId);
    const reconciled = reconcileOwnerCashFloatDecision(request, expected);
    if (reconciled) {
      return { kind: 'reconciled', request: reconciled };
    }
    return { kind: 'error', error: mapped, request };
  } catch {
    return {
      kind: 'error',
      error: mapped,
      request: null,
    };
  }
}

async function reconcileAfterAmbiguousFulfilment(
  requestId: string,
  mapped: BusinessOwnerCashFloatError,
  expectedManualReference: string | null
): Promise<OwnerCashFloatFulfilOutcome> {
  if (
    mapped.kind === 'conflicting_fulfilment' ||
    mapped.kind === 'not_approved' ||
    mapped.kind === 'already_completed' ||
    mapped.kind === 'failed_precondition'
  ) {
    let request: OwnerCashFloatRequestListItem | null = null;
    try {
      request = (await getBusinessOwnerCashFloatRequest(requestId)).request;
    } catch {
      request = null;
    }
    return { kind: 'conflict', error: mapped, request };
  }

  if (!isAmbiguousOwnerCashFloatNetworkError(mapped)) {
    return { kind: 'error', error: mapped, request: null };
  }

  try {
    const { request } = await getBusinessOwnerCashFloatRequest(requestId);
    const reconciled = reconcileOwnerCashFloatFulfilment(
      request,
      expectedManualReference
    );
    if (reconciled) {
      return { kind: 'reconciled', request: reconciled };
    }
    return { kind: 'error', error: mapped, request };
  } catch {
    return {
      kind: 'error',
      error: mapped,
      request: null,
    };
  }
}
