import type {
  AdminVendorCatalogSource,
  AdminVendorEligibility,
  AdminVendorEligibilityDimension,
  AdminVendorEligibilityStatus,
  AdminVendorListItem,
  AdminVendorType,
  AdminVendorsError,
  AdminVendorsErrorKind,
  GetAdminVendorEligibilityResponse,
  GetAdminVendorResponse,
  ListAdminVendorsResponse,
} from '../types/adminVendors';
import {
  ADMIN_VENDOR_CATALOG_SOURCE,
  ADMIN_VENDOR_ELIGIBILITY_STATUSES,
  ADMIN_VENDOR_TYPES,
  WALK_IN_PURCHASE_RULE_SOURCE,
} from '../types/adminVendors';
import { ADMIN_BUSINESS_ID_PATTERN } from '../types/adminBusinesses';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readNullableString(value: unknown): string | null {
  const trimmed = asTrimmedString(value);
  return trimmed === '' ? null : trimmed;
}

function readRequiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') {
    throw {
      kind: 'invalid_argument',
      message: `Invalid Admin Vendor field: ${field}.`,
    } satisfies AdminVendorsError;
  }
  return value;
}

export function adminVendorsErrorMessage(kind: AdminVendorsErrorKind): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to view Vendors.';
    case 'permission':
      return 'This account is not authorised to view the Vendor catalog.';
    case 'not_found':
      return 'Vendor not found.';
    case 'invalid_argument':
      return 'Invalid Vendor directory request.';
    case 'failed_precondition':
      return 'Vendor catalog cannot be loaded in the current state.';
    case 'service_unavailable':
      return 'Vendor catalog is temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to load Vendors right now.';
  }
}

export function mapAdminVendorsError(err: unknown): AdminVendorsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as AdminVendorsError).message === 'string'
  ) {
    return err as AdminVendorsError;
  }

  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const messageFromServer =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message || '')
      : '';
  const normalized = code.replace(/^functions\//, '');

  if (normalized === 'unauthenticated' || /unauthenticated/i.test(code)) {
    return {
      kind: 'unauthenticated',
      message: adminVendorsErrorMessage('unauthenticated'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'permission-denied' ||
    normalized === 'permission_denied'
  ) {
    return {
      kind: 'permission',
      message: adminVendorsErrorMessage('permission'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'not-found' || /not found/i.test(messageFromServer)) {
    const lower = messageFromServer.toLowerCase();
    const message = /business/i.test(lower)
      ? 'Business was not found.'
      : adminVendorsErrorMessage('not_found');
    return {
      kind: 'not_found',
      message,
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'invalid-argument') {
    return {
      kind: 'invalid_argument',
      message:
        messageFromServer.trim() ||
        adminVendorsErrorMessage('invalid_argument'),
      code: normalized || code || undefined,
    };
  }
  if (normalized === 'failed-precondition') {
    return {
      kind: 'failed_precondition',
      message: adminVendorsErrorMessage('failed_precondition'),
      code: normalized || code || undefined,
    };
  }
  if (
    normalized === 'unavailable' ||
    normalized === 'deadline-exceeded' ||
    /network|unavailable/i.test(messageFromServer)
  ) {
    return {
      kind: 'service_unavailable',
      message: adminVendorsErrorMessage('service_unavailable'),
      code: normalized || code || undefined,
    };
  }

  return {
    kind: 'unknown',
    message: adminVendorsErrorMessage('unknown'),
    code: normalized || code || undefined,
  };
}

function readVendorType(value: unknown): AdminVendorType {
  const raw = asTrimmedString(value);
  if (!(ADMIN_VENDOR_TYPES as readonly string[]).includes(raw)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor vendorType.',
    } satisfies AdminVendorsError;
  }
  return raw as AdminVendorType;
}

function readCatalogSource(value: unknown): AdminVendorCatalogSource {
  const raw = asTrimmedString(value);
  if (raw !== ADMIN_VENDOR_CATALOG_SOURCE) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor catalogSource.',
    } satisfies AdminVendorsError;
  }
  return ADMIN_VENDOR_CATALOG_SOURCE;
}

/**
 * Strict 22V allowlist parser. Never invents TB-VND ids, status, volume,
 * logos, or editable catalog fields.
 */
export function parseAdminVendorListItem(value: unknown): AdminVendorListItem {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor payload.',
    } satisfies AdminVendorsError;
  }

  const vendorCode = asTrimmedString(root.vendorCode);
  const vendorName = asTrimmedString(root.vendorName);
  if (!vendorCode || !vendorName) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor vendorCode/vendorName.',
    } satisfies AdminVendorsError;
  }

  return {
    vendorCode,
    vendorName,
    vendorType: readVendorType(root.vendorType),
    catalogSource: readCatalogSource(root.catalogSource),
  };
}

export function parseListAdminVendorsResponse(
  data: unknown
): ListAdminVendorsResponse {
  const root = asRecord(data);
  if (!root || !Array.isArray(root.vendors)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid listAdminVendors response.',
    } satisfies AdminVendorsError;
  }
  const nextRaw = root.nextPageToken;
  const nextPageToken =
    nextRaw === null || nextRaw === undefined
      ? null
      : typeof nextRaw === 'string' && nextRaw.trim() !== ''
        ? nextRaw.trim()
        : null;

  return {
    vendors: root.vendors.map((row) => parseAdminVendorListItem(row)),
    nextPageToken,
  };
}

export function parseGetAdminVendorResponse(
  data: unknown
): GetAdminVendorResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminVendor response.',
    } satisfies AdminVendorsError;
  }
  return { vendor: parseAdminVendorListItem(root.vendor) };
}

function readEligibilityStatus(value: unknown): AdminVendorEligibilityStatus {
  const raw = asTrimmedString(value);
  if (!(ADMIN_VENDOR_ELIGIBILITY_STATUSES as readonly string[]).includes(raw)) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor eligibility status.',
    } satisfies AdminVendorsError;
  }
  return raw as AdminVendorEligibilityStatus;
}

function parseEligibilityDimension(
  value: unknown,
  label: string
): AdminVendorEligibilityDimension {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: `Invalid ${label} eligibility dimension.`,
    } satisfies AdminVendorsError;
  }
  const status = readEligibilityStatus(root.status);
  const reason =
    root.reason === null || root.reason === undefined
      ? null
      : typeof root.reason === 'string'
        ? root.reason.trim() || null
        : (() => {
            throw {
              kind: 'invalid_argument',
              message: `Invalid ${label} reason.`,
            } satisfies AdminVendorsError;
          })();
  if (status !== 'eligible' && !reason) {
    throw {
      kind: 'invalid_argument',
      message: `${label} requires a reason when not eligible.`,
    } satisfies AdminVendorsError;
  }
  return { status, reason };
}

export function parseAdminVendorEligibility(
  value: unknown
): AdminVendorEligibility {
  const root = asRecord(value);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor eligibility payload.',
    } satisfies AdminVendorsError;
  }

  const vendorCode = asTrimmedString(root.vendorCode);
  if (!vendorCode) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid Admin Vendor eligibility vendorCode.',
    } satisfies AdminVendorsError;
  }

  const vendor = parseAdminVendorListItem(root.vendor);
  if (vendor.vendorCode !== vendorCode) {
    throw {
      kind: 'invalid_argument',
      message: 'Eligibility vendorCode does not match vendor.vendorCode.',
    } satisfies AdminVendorsError;
  }

  const platformCatalogRoot = asRecord(root.platformCatalog);
  if (!platformCatalogRoot) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid platformCatalog dimension.',
    } satisfies AdminVendorsError;
  }
  const platformBase = parseEligibilityDimension(
    platformCatalogRoot,
    'platformCatalog'
  );
  const platformCatalog = {
    ...platformBase,
    vendorType: readVendorType(platformCatalogRoot.vendorType),
    vendorName: asTrimmedString(platformCatalogRoot.vendorName),
  };
  if (!platformCatalog.vendorName) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid platformCatalog.vendorName.',
    } satisfies AdminVendorsError;
  }

  const businessRoot = asRecord(root.businessApprovedProvider);
  if (!businessRoot) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid businessApprovedProvider dimension.',
    } satisfies AdminVendorsError;
  }
  const businessBase = parseEligibilityDimension(
    businessRoot,
    'businessApprovedProvider'
  );
  let businessId: string | null = null;
  if (businessRoot.businessId !== null && businessRoot.businessId !== undefined) {
    const id = asTrimmedString(businessRoot.businessId);
    if (!ADMIN_BUSINESS_ID_PATTERN.test(id)) {
      throw {
        kind: 'invalid_argument',
        message: 'Invalid businessApprovedProvider.businessId.',
      } satisfies AdminVendorsError;
    }
    businessId = id;
  }
  let approved: boolean | null = null;
  if (businessRoot.approved !== null && businessRoot.approved !== undefined) {
    approved = readRequiredBoolean(businessRoot.approved, 'approved');
  }
  if (businessBase.status === 'unavailable') {
    if (businessId !== null || approved !== null) {
      throw {
        kind: 'invalid_argument',
        message:
          'businessApprovedProvider unavailable must not claim a business approval.',
      } satisfies AdminVendorsError;
    }
  }
  const businessApprovedProvider = {
    ...businessBase,
    businessId,
    approved,
  };

  const walkInRoot = asRecord(root.walkInPurchaseOperationalRule);
  if (!walkInRoot) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid walkInPurchaseOperationalRule dimension.',
    } satisfies AdminVendorsError;
  }
  const walkInBase = parseEligibilityDimension(
    walkInRoot,
    'walkInPurchaseOperationalRule'
  );
  const walkInSource = asTrimmedString(walkInRoot.source);
  if (walkInSource !== WALK_IN_PURCHASE_RULE_SOURCE) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid walkInPurchaseOperationalRule.source.',
    } satisfies AdminVendorsError;
  }
  const walkInPurchaseOperationalRule = {
    ...walkInBase,
    source: WALK_IN_PURCHASE_RULE_SOURCE,
  };

  return {
    vendorCode,
    vendor,
    platformCatalog,
    businessApprovedProvider,
    walkInPurchaseOperationalRule,
    platformServiceMatrix: parseEligibilityDimension(
      root.platformServiceMatrix,
      'platformServiceMatrix'
    ),
    supportedTransactionUsesCatalog: parseEligibilityDimension(
      root.supportedTransactionUsesCatalog,
      'supportedTransactionUsesCatalog'
    ),
  };
}

export function parseGetAdminVendorEligibilityResponse(
  data: unknown
): GetAdminVendorEligibilityResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'invalid_argument',
      message: 'Invalid getAdminVendorEligibility response.',
    } satisfies AdminVendorsError;
  }
  return { eligibility: parseAdminVendorEligibility(root.eligibility) };
}

export function adminVendorTypeLabel(type: AdminVendorType): string {
  return type === 'mno' ? 'Mobile network (MNO)' : 'Bank';
}

export function adminVendorEligibilityStatusLabel(
  status: AdminVendorEligibilityStatus
): string {
  switch (status) {
    case 'eligible':
      return 'Eligible';
    case 'ineligible':
      return 'Ineligible';
    case 'unavailable':
      return 'Unavailable';
  }
}
