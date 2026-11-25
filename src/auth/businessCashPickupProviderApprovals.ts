import type {
  BusinessCashPickupProviderApprovalsError,
  BusinessCashPickupProviderApprovalsErrorKind,
  BusinessCashPickupProviderApprovalsResponse,
  CashPickupVendor,
  CashPickupVendorType,
} from '../types/businessCashPickupProviderApprovals';
import {
  BUSINESS_ID_PATTERN,
  CASH_PICKUP_CATALOG_VENDORS,
  CASH_PICKUP_PROVIDER_APPROVALS_INITIAL_REVISION,
} from '../types/businessCashPickupProviderApprovals';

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

function readNonNegativeInt(value: unknown, fallback = 0): number {
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }
  return fallback;
}

export function businessCashPickupProviderApprovalsErrorMessage(
  kind: BusinessCashPickupProviderApprovalsErrorKind
): string {
  switch (kind) {
    case 'unauthenticated':
      return 'Sign in as a verified Firebase Super Admin to manage Cash Pickup provider approvals.';
    case 'permission':
      return 'This account is not authorised to manage Cash Pickup provider approvals.';
    case 'not_found':
      return 'Business was not found.';
    case 'failed_precondition':
      return 'Cash Pickup providers can only be approved for an Active Business.';
    case 'invalid_argument':
      return 'Invalid Cash Pickup provider approvals request.';
    case 'aborted':
      return 'Provider approvals were updated by another admin. Reload and review the current list before saving again.';
    case 'service_unavailable':
      return 'Cash Pickup provider approvals are temporarily unavailable. Please try again shortly.';
    default:
      return 'Unable to update Cash Pickup provider approvals right now.';
  }
}

export function findCashPickupCatalogVendor(
  vendorType: string,
  vendorName: string,
  vendorCode: string
): CashPickupVendor | undefined {
  return CASH_PICKUP_CATALOG_VENDORS.find(
    (vendor) =>
      vendor.vendorType === vendorType &&
      vendor.vendorName === vendorName &&
      vendor.vendorCode === vendorCode
  );
}

export function parseCashPickupVendor(value: unknown): CashPickupVendor | null {
  const root = asRecord(value);
  if (!root) return null;
  const vendorType = asTrimmedString(root.vendorType) as CashPickupVendorType;
  const vendorName = asTrimmedString(root.vendorName);
  const vendorCode = asTrimmedString(root.vendorCode);
  if (!vendorType || !vendorName || !vendorCode) return null;
  const catalog = findCashPickupCatalogVendor(
    vendorType,
    vendorName,
    vendorCode
  );
  return catalog ? { ...catalog } : null;
}

export function parseBusinessCashPickupProviderApprovalsResponse(
  data: unknown
): BusinessCashPickupProviderApprovalsResponse {
  const root = asRecord(data);
  if (!root) {
    throw {
      kind: 'service_unavailable',
      message: 'Empty Cash Pickup provider approvals response.',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }

  const businessId = asTrimmedString(root.businessId);
  if (!businessId || !BUSINESS_ID_PATTERN.test(businessId)) {
    throw {
      kind: 'service_unavailable',
      message: 'Approvals response was missing a canonical Business ID.',
    } satisfies BusinessCashPickupProviderApprovalsError;
  }

  const rawProviders = Array.isArray(root.providers) ? root.providers : [];
  const providers: CashPickupVendor[] = [];
  const seen = new Set<string>();
  for (const entry of rawProviders) {
    const vendor = parseCashPickupVendor(entry);
    if (!vendor || seen.has(vendor.vendorCode)) continue;
    seen.add(vendor.vendorCode);
    providers.push(vendor);
  }
  providers.sort((a, b) => a.vendorCode.localeCompare(b.vendorCode));

  return {
    businessId,
    providers,
    revision: readNonNegativeInt(
      root.revision,
      CASH_PICKUP_PROVIDER_APPROVALS_INITIAL_REVISION
    ),
    updatedAt: readNullableString(root.updatedAt),
    updatedByAdminId: readNullableString(root.updatedByAdminId),
  };
}

export function mapBusinessCashPickupProviderApprovalsError(
  err: unknown
): BusinessCashPickupProviderApprovalsError {
  if (
    err &&
    typeof err === 'object' &&
    'kind' in err &&
    'message' in err &&
    typeof (err as BusinessCashPickupProviderApprovalsError).message ===
      'string'
  ) {
    return err as BusinessCashPickupProviderApprovalsError;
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

  const kindMap: Record<
    string,
    BusinessCashPickupProviderApprovalsErrorKind
  > = {
    unauthenticated: 'unauthenticated',
    'permission-denied': 'permission',
    'not-found': 'not_found',
    'failed-precondition': 'failed_precondition',
    'invalid-argument': 'invalid_argument',
    aborted: 'aborted',
    unavailable: 'service_unavailable',
    internal: 'service_unavailable',
    'deadline-exceeded': 'service_unavailable',
    'resource-exhausted': 'service_unavailable',
  };

  const kind = kindMap[normalized] || 'unknown';
  return {
    kind,
    code: normalized || code || undefined,
    message:
      messageFromServer ||
      businessCashPickupProviderApprovalsErrorMessage(
        kind === 'unknown' ? 'unknown' : kind
      ),
  };
}

export function providerSelectionKey(vendor: CashPickupVendor): string {
  return `${vendor.vendorType}|${vendor.vendorName}|${vendor.vendorCode}`;
}

export function providersEqual(
  a: readonly CashPickupVendor[],
  b: readonly CashPickupVendor[]
): boolean {
  if (a.length !== b.length) return false;
  const keysA = a.map(providerSelectionKey).sort();
  const keysB = b.map(providerSelectionKey).sort();
  return keysA.every((key, index) => key === keysB[index]);
}
