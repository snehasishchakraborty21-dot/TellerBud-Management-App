import { httpsCallable } from 'firebase/functions';
import {
  findCashPickupCatalogVendor,
  mapBusinessCashPickupProviderApprovalsError,
  parseBusinessCashPickupProviderApprovalsResponse,
} from '../auth/businessCashPickupProviderApprovals';
import {
  getFirebaseAuth,
  getFirebaseFunctions,
  isFirebaseClientConfigured,
} from '../lib/firebase';
import type {
  BusinessCashPickupProviderApprovalsError,
  BusinessCashPickupProviderApprovalsResponse,
  CashPickupVendor,
  SetBusinessCashPickupProviderApprovalsInput,
} from '../types/businessCashPickupProviderApprovals';
import { BUSINESS_ID_PATTERN } from '../types/businessCashPickupProviderApprovals';

async function assertSignedInSuperAdminSession(): Promise<void> {
  if (!isFirebaseClientConfigured()) {
    throw {
      kind: 'service_unavailable',
      message:
        'Firebase is not configured. Cash Pickup provider approvals require a live Super Admin session.',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }
  if (!getFirebaseAuth().currentUser) {
    throw {
      kind: 'unauthenticated',
      message:
        'Sign in as a verified Firebase Super Admin to manage Cash Pickup provider approvals.',
      code: 'unauthenticated',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }
}

function normalizeProvidersForSave(
  providers: CashPickupVendor[]
): CashPickupVendor[] {
  const out: CashPickupVendor[] = [];
  const seen = new Set<string>();
  for (const entry of providers) {
    const catalog = findCashPickupCatalogVendor(
      entry.vendorType,
      entry.vendorName,
      entry.vendorCode
    );
    if (!catalog || seen.has(catalog.vendorCode)) continue;
    seen.add(catalog.vendorCode);
    out.push({
      vendorType: catalog.vendorType,
      vendorName: catalog.vendorName,
      vendorCode: catalog.vendorCode,
    });
  }
  out.sort((a, b) => a.vendorCode.localeCompare(b.vendorCode));
  return out;
}

/** Super Admin: `getBusinessCashPickupProviderApprovals` — { businessId }. */
export async function getBusinessCashPickupProviderApprovals(
  businessId: string
): Promise<BusinessCashPickupProviderApprovalsResponse> {
  const id = businessId.trim();
  if (!BUSINESS_ID_PATTERN.test(id)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical Business ID (TB-BIZ-######).',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'getBusinessCashPickupProviderApprovals'
    );
    const result = await callable({ businessId: id });
    return parseBusinessCashPickupProviderApprovalsResponse(result.data);
  } catch (err) {
    throw mapBusinessCashPickupProviderApprovalsError(err);
  }
}

/**
 * Super Admin: `setBusinessCashPickupProviderApprovals` —
 * { businessId, providers, expectedRevision }.
 * An empty providers array clears all approvals.
 */
export async function setBusinessCashPickupProviderApprovals(
  input: SetBusinessCashPickupProviderApprovalsInput
): Promise<BusinessCashPickupProviderApprovalsResponse> {
  const businessId = input.businessId.trim();
  if (!BUSINESS_ID_PATTERN.test(businessId)) {
    throw {
      kind: 'invalid_argument',
      message: 'businessId must be a canonical Business ID (TB-BIZ-######).',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }
  if (
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  ) {
    throw {
      kind: 'invalid_argument',
      message: 'expectedRevision must be a non-negative integer.',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }
  const providers = normalizeProvidersForSave(input.providers);
  try {
    await assertSignedInSuperAdminSession();
    const callable = httpsCallable(
      getFirebaseFunctions(),
      'setBusinessCashPickupProviderApprovals'
    );
    const result = await callable({
      businessId,
      providers,
      expectedRevision: input.expectedRevision,
    });
    return parseBusinessCashPickupProviderApprovalsResponse(result.data);
  } catch (err) {
    throw mapBusinessCashPickupProviderApprovalsError(err);
  }
}
