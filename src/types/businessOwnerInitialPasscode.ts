/**
 * Super Admin: issueBusinessOwnerInitialPasscode (us-central1).
 * Request allowlist: businessOwnerId | passcode | confirmPasscode only.
 * Response never includes plaintext passcode or hash.
 */

export const OWNER_INITIAL_PASSCODE_PATTERN = /^\d{6}$/;
export const OWNER_PUBLIC_ID_PATTERN = /^TB-BOO-\d{6}$/;

export const OWNER_INITIAL_PASSCODE_AUDIT_ACTION =
  'Owner Initial Passcode Issued';

export type OwnerInitialPasscodeAuthLinkOutcome =
  | 'linked'
  | 'already_linked'
  | 'pending_retry'
  | 'conflict';

export interface IssueBusinessOwnerInitialPasscodeRequest {
  businessOwnerId: string;
  passcode: string;
  confirmPasscode: string;
}

export interface OwnerInitialPasscodeAdminHandoff {
  method: 'admin_typed_out_of_band';
  instruction: string;
}

/** Successful receipt — never contains passcode/hash. */
export interface IssueBusinessOwnerInitialPasscodeResponse {
  businessOwnerId: string;
  businessId: string;
  email: string;
  passcodeIssued: boolean;
  alreadyIssued: boolean;
  ownerStatus: string;
  authLinkOutcome: OwnerInitialPasscodeAuthLinkOutcome;
  adminHandoff: OwnerInitialPasscodeAdminHandoff;
}

export type BusinessOwnerInitialPasscodeErrorKind =
  | 'unauthenticated'
  | 'permission'
  | 'not_found'
  | 'failed_precondition'
  | 'invalid_argument'
  | 'already_exists'
  | 'ambiguous'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerInitialPasscodeError {
  kind: BusinessOwnerInitialPasscodeErrorKind;
  message: string;
  code?: string;
}
