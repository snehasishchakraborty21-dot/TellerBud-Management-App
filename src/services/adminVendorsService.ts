import { httpsCallable } from 'firebase/functions';
import {
  mapAdminVendorsError,
  parseGetAdminVendorEligibilityResponse,
  parseGetAdminVendorResponse,
  parseListAdminVendorsResponse,
} from '../auth/adminVendors';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import { ADMIN_BUSINESS_ID_PATTERN } from '../types/adminBusinesses';
import type {
  AdminVendorsError,
  GetAdminVendorEligibilityInput,
  GetAdminVendorEligibilityResponse,
  GetAdminVendorResponse,
  ListAdminVendorsInput,
  ListAdminVendorsResponse,
} from '../types/adminVendors';
import {
  DEFAULT_ADMIN_VENDORS_PAGE_SIZE,
  MAX_ADMIN_VENDORS_PAGE_SIZE,
} from '../types/adminVendors';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Vendor catalog requires a live Super Admin session.',
    } satisfies AdminVendorsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to view Vendors.',
      code: 'unauthenticated',
    } satisfies AdminVendorsError;
  }
}

function clampPageSize(pageSize?: number): number {
  return Math.min(
    Math.max(pageSize ?? DEFAULT_ADMIN_VENDORS_PAGE_SIZE, 1),
    MAX_ADMIN_VENDORS_PAGE_SIZE
  );
}

/**
 * Super Admin: one page of `listAdminVendors` (us-central1).
 * Payload allowlist: pageSize?, pageToken? only.
 */
export async function listAdminVendorsPage(
  input?: ListAdminVendorsInput
): Promise<ListAdminVendorsResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const payload: Record<string, unknown> = {
      pageSize: clampPageSize(input?.pageSize),
    };
    const token = input?.pageToken?.trim();
    if (token) payload.pageToken = token;

    const callable = httpsCallable(getFirebaseFunctions(), 'listAdminVendors');
    const result = await callable(payload);
    return parseListAdminVendorsResponse(result.data);
  } catch (err) {
    throw mapAdminVendorsError(err);
  }
}

/**
 * Super Admin: `getAdminVendor` by vendorCode only.
 * Never substitutes a list row or mock Vendor.
 */
export async function getAdminVendor(
  vendorCode: string
): Promise<GetAdminVendorResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const code = vendorCode.trim();
    if (!code) {
      throw {
        kind: 'invalid_argument',
        message: 'vendorCode is required.',
      } satisfies AdminVendorsError;
    }
    const callable = httpsCallable(getFirebaseFunctions(), 'getAdminVendor');
    const result = await callable({ vendorCode: code });
    return parseGetAdminVendorResponse(result.data);
  } catch (err) {
    throw mapAdminVendorsError(err);
  }
}

/**
 * Super Admin: read-only `getAdminVendorEligibility`.
 * Never calls setBusinessCashPickupProviderApprovals.
 */
export async function getAdminVendorEligibility(
  input: GetAdminVendorEligibilityInput
): Promise<GetAdminVendorEligibilityResponse> {
  try {
    await assertSignedInSuperAdminSession();
    const vendorCode = input.vendorCode.trim();
    if (!vendorCode) {
      throw {
        kind: 'invalid_argument',
        message: 'vendorCode is required.',
      } satisfies AdminVendorsError;
    }
    const payload: Record<string, unknown> = { vendorCode };
    const businessId = input.businessId?.trim();
    if (businessId) {
      if (!ADMIN_BUSINESS_ID_PATTERN.test(businessId)) {
        throw {
          kind: 'invalid_argument',
          message: 'businessId must be a TB-BIZ-###### id when provided.',
        } satisfies AdminVendorsError;
      }
      payload.businessId = businessId;
    }

    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getAdminVendorEligibility'
    );
    const result = await callable(payload);
    return parseGetAdminVendorEligibilityResponse(result.data);
  } catch (err) {
    throw mapAdminVendorsError(err);
  }
}
