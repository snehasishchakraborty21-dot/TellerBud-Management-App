/** Request body for the us-central1 `signInBusinessOwner` callable. */
export interface SignInBusinessOwnerRequest {
  businessOwnerId: string;
  passcode: string;
}

/** Successful sign-in response — only `customToken` is consumed by the client. */
export interface SignInBusinessOwnerResponse {
  customToken: string;
}

export interface BusinessOwnerSessionOwner {
  businessOwnerId: string;
  fullName: string;
  email: string;
  accountStatus: 'Active' | 'Suspended' | 'Pending';
}

export interface BusinessOwnerSessionBusiness {
  businessId: string;
  businessName: string;
}

/** Confirmed Owner portal session from `getBusinessOwnerSession`. */
export interface BusinessOwnerSession {
  owner: BusinessOwnerSessionOwner;
  business: BusinessOwnerSessionBusiness;
}

export type BusinessOwnerAuthErrorKind =
  | 'invalid_credentials'
  | 'throttled'
  | 'missing_access'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerAuthError {
  kind: BusinessOwnerAuthErrorKind;
  message: string;
  code?: string;
}
