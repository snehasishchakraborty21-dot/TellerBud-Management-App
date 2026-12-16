/**
 * Super Admin Vendor Directory + Eligibility DTOs
 * (listAdminVendors / getAdminVendor / getAdminVendorEligibility — Step 22V).
 *
 * Catalog is server-owned CASH_PICKUP_VENDORS. No TB-VND-* ids, status,
 * logos, transaction volume, or editable Management prototype fields.
 */

export const ADMIN_VENDOR_TYPES = ['mno', 'bank'] as const;
export type AdminVendorType = (typeof ADMIN_VENDOR_TYPES)[number];

export const ADMIN_VENDOR_CATALOG_SOURCE = 'CASH_PICKUP_VENDORS' as const;
export type AdminVendorCatalogSource = typeof ADMIN_VENDOR_CATALOG_SOURCE;

export const DEFAULT_ADMIN_VENDORS_PAGE_SIZE = 20;
export const MAX_ADMIN_VENDORS_PAGE_SIZE = 50;

/** Allowlisted Vendor Directory row from listAdminVendors / getAdminVendor. */
export interface AdminVendorListItem {
  vendorCode: string;
  vendorName: string;
  vendorType: AdminVendorType;
  catalogSource: AdminVendorCatalogSource;
}

export type AdminVendorDetails = AdminVendorListItem;

export interface ListAdminVendorsInput {
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListAdminVendorsResponse {
  vendors: AdminVendorListItem[];
  nextPageToken: string | null;
}

export interface GetAdminVendorResponse {
  vendor: AdminVendorDetails;
}

export const ADMIN_VENDOR_ELIGIBILITY_STATUSES = [
  'eligible',
  'ineligible',
  'unavailable',
] as const;

export type AdminVendorEligibilityStatus =
  (typeof ADMIN_VENDOR_ELIGIBILITY_STATUSES)[number];

export interface AdminVendorEligibilityDimension {
  status: AdminVendorEligibilityStatus;
  reason: string | null;
}

export const WALK_IN_PURCHASE_RULE_SOURCE =
  'agent_walk_in_create.resolveWalkInVendor' as const;

/**
 * Five distinct Step 22V eligibility dimensions — never collapsed into one
 * “eligible” badge. Catalog inclusion does not authorize every service.
 */
export interface AdminVendorEligibility {
  vendorCode: string;
  vendor: AdminVendorListItem;
  platformCatalog: AdminVendorEligibilityDimension & {
    vendorType: AdminVendorType;
    vendorName: string;
  };
  businessApprovedProvider: AdminVendorEligibilityDimension & {
    businessId: string | null;
    approved: boolean | null;
  };
  walkInPurchaseOperationalRule: AdminVendorEligibilityDimension & {
    source: typeof WALK_IN_PURCHASE_RULE_SOURCE;
  };
  platformServiceMatrix: AdminVendorEligibilityDimension;
  supportedTransactionUsesCatalog: AdminVendorEligibilityDimension;
}

export interface GetAdminVendorEligibilityInput {
  vendorCode: string;
  businessId?: string | null;
}

export interface GetAdminVendorEligibilityResponse {
  eligibility: AdminVendorEligibility;
}

export type AdminVendorsErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminVendorsError {
  kind: AdminVendorsErrorKind;
  message: string;
  code?: string;
}
