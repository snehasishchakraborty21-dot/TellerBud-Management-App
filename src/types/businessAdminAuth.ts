/** Request body for the us-central1 `signInBusinessAdmin` phone login. */
export interface SignInBusinessAdminRequest {
  /** Zambia phone, canonical +260XXXXXXXXX after client normalization. */
  phone: string;
  passcode: string;
}

/** Successful sign-in response — only `customToken` is consumed by the client. */
export interface SignInBusinessAdminResponse {
  customToken: string;
}

export interface BusinessAdminSessionAdmin {
  /** Canonical public BA / Staff ID (TB-BAD-######). */
  publicBusinessAdminId: string;
  fullName: string;
  email: string;
  accountStatus: 'Active' | 'Suspended' | 'Pending';
}

export interface BusinessAdminSessionBusiness {
  businessId: string;
  businessName: string;
}

/** Confirmed BA portal session from `getBusinessAdminSession`. */
export interface BusinessAdminSession {
  admin: BusinessAdminSessionAdmin;
  business: BusinessAdminSessionBusiness;
}

export type BusinessAdminAuthErrorKind =
  | 'invalid_credentials'
  | 'throttled'
  | 'missing_access'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminAuthError {
  kind: BusinessAdminAuthErrorKind;
  message: string;
  code?: string;
}

/**
 * Self-service `changeBusinessAdminPasscode` — BA authenticated only.
 * Never reuse Owner `resetBusinessAdminStaffPasscode` from this path.
 */
export interface ChangeBusinessAdminPasscodeInput {
  currentPasscode: string;
  newPasscode: string;
}

/** Success only when the callable returns passcodeChanged: true. */
export interface ChangeBusinessAdminPasscodeResponse {
  passcodeChanged: true;
}

export type BusinessAdminChangePasscodeErrorKind =
  | 'wrong_current'
  | 'lockout'
  | 'invalid_argument'
  | 'inactive_session'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessAdminChangePasscodeError {
  kind: BusinessAdminChangePasscodeErrorKind;
  message: string;
  code?: string;
}
