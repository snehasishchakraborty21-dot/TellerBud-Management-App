/**
 * Super Admin Customer Directory DTOs
 * (listAdminCustomers / getAdminCustomer — Step 22S allowlist).
 *
 * customerId is the Auth uid (document id). No TB-CUS-* public ids,
 * wallet balances, NRC/selfie bytes, or activity counts.
 */

export const CUSTOMER_REGISTRATION_STATUS_INCOMPLETE = 'incomplete' as const;
export const CUSTOMER_REGISTRATION_STATUS_ACTIVE = 'active' as const;

export const CUSTOMER_REGISTRATION_STATUSES = [
  CUSTOMER_REGISTRATION_STATUS_INCOMPLETE,
  CUSTOMER_REGISTRATION_STATUS_ACTIVE,
] as const;

export type CustomerRegistrationStatus =
  (typeof CUSTOMER_REGISTRATION_STATUSES)[number];

export const DEFAULT_ADMIN_CUSTOMERS_PAGE_SIZE = 20;
export const MAX_ADMIN_CUSTOMERS_PAGE_SIZE = 50;

/** Allowlisted Customer Directory row from listAdminCustomers / getAdminCustomer. */
export interface AdminCustomerListItem {
  customerId: string;
  firstName: string | null;
  lastName: string | null;
  customerName: string | null;
  phoneE164: string | null;
  phoneVerified: boolean;
  phoneVerifiedAt: string | null;
  registrationStatus: CustomerRegistrationStatus;
  registrationComplete: boolean;
  registrationCompletedAt: string | null;
  country: string | null;
  /** Registration step flag — not a document preview or KYC approval. */
  nrcSubmitted: boolean;
  /** Registration step flag — not a selfie preview or identity approval. */
  selfieSubmitted: boolean;
  passcodeSaved: boolean;
  securityQuestionsSaved: boolean;
  termsAcceptedVersion: string | null;
  privacyAcceptedVersion: string | null;
  policiesAcceptedAt: string | null;
  profileUpdatedAt: string | null;
  avatarInitials: string;
}

export interface ListAdminCustomersInput {
  pageSize?: number;
  pageToken?: string | null;
}

export interface ListAdminCustomersResponse {
  customers: AdminCustomerListItem[];
  nextPageToken: string | null;
}

export interface GetAdminCustomerResponse {
  customer: AdminCustomerListItem;
}

export type AdminCustomersErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'invalid_argument'
  | 'failed_precondition'
  | 'service_unavailable'
  | 'unknown';

export interface AdminCustomersError {
  kind: AdminCustomersErrorKind;
  message: string;
  code?: string;
}
