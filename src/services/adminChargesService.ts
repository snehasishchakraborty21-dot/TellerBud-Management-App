import { httpsCallable } from 'firebase/functions';
import {
  mapAdminChargesError,
  parseGetAdminChargeResponse,
  parseListAdminChargesResponse,
} from '../auth/adminCharges';
import { areLiveAdminChargesReadsEnabled } from '../config/liveAdminChargesReads';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  AdminChargeRequestStatus,
  AdminChargesError,
  GetAdminChargeResponse,
  ListAdminChargesInput,
  ListAdminChargesResponse,
} from '../types/adminCharges';
import {
  ADMIN_CHARGE_REQUEST_STATUSES,
  DEFAULT_ADMIN_CHARGES_PAGE_SIZE,
  MAX_ADMIN_CHARGES_PAGE_SIZE,
} from '../types/adminCharges';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!areLiveAdminChargesReadsEnabled()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Reservation Charge reads are not available until listAdminCharges and getAdminCharge are deployed.',
    } satisfies AdminChargesError;
  }
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Reservation Charge reads require a live Super Admin session.',
    } satisfies AdminChargesError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Reservation Charges.',
      code: 'unauthenticated',
    } satisfies AdminChargesError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_CHARGES_PAGE_SIZE, 1),
    MAX_ADMIN_CHARGES_PAGE_SIZE
  );
}

function requireChargeId(chargeId: string): string {
  const id = chargeId.trim();
  if (!id || id.includes('/') || id.includes('\\') || id.length > 128) {
    throw {
      kind: 'invalid_argument',
      message: 'chargeId must be a Cash Pickup request identifier.',
    } satisfies AdminChargesError;
  }
  return id;
}

function requireStatus(
  status?: AdminChargeRequestStatus | null
): AdminChargeRequestStatus | null {
  if (status === undefined || status === null) return null;
  if (!(ADMIN_CHARGE_REQUEST_STATUSES as readonly string[]).includes(status)) {
    throw {
      kind: 'invalid_argument',
      message:
        'status must be awaiting_agent, agent_assigned, completed, cancelled, or expired.',
    } satisfies AdminChargesError;
  }
  return status;
}

/**
 * Super Admin: one page of `listAdminCharges` (us-central1).
 * Payload allowlist: status?, pageSize?, pageToken? only.
 */
export async function listAdminCharges(
  input: ListAdminChargesInput = {}
): Promise<ListAdminChargesResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input.pageSize),
    };
    const status = requireStatus(input.status);
    if (status) payload.status = status;
    const token = input.pageToken?.trim();
    if (token) payload.pageToken = token;

    const callable = httpsCallable(getFirebaseFunctions(), 'listAdminCharges');
    const result = await callable(payload);
    return parseListAdminChargesResponse(result.data);
  } catch (err) {
    throw mapAdminChargesError(err);
  }
}

/**
 * Super Admin: `getAdminCharge` by chargeId only.
 * Never substitutes a list row or mock charge.
 */
export async function getAdminCharge(
  chargeId: string
): Promise<GetAdminChargeResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const id = requireChargeId(chargeId);
    const callable = httpsCallable(getFirebaseFunctions(), 'getAdminCharge');
    const result = await callable({ chargeId: id });
    return parseGetAdminChargeResponse(result.data, id);
  } catch (err) {
    throw mapAdminChargesError(err);
  }
}
