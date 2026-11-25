/**
 * Request body for us-central1 `completeBusinessOwnerPasscodeSetup`.
 * Matches the backend parse contract (token + matching six-digit passcodes).
 */
export interface CompleteBusinessOwnerPasscodeSetupRequest {
  token: string;
  passcode: string;
  confirmPasscode: string;
}

/**
 * Distinguishes Auth-link outcomes after passcode redemption.
 * - `active`: Auth linking succeeded — Owner may sign in.
 * - `pending_passcode_setup`: Passcode saved; Auth linking still pending.
 */
export type BusinessOwnerPasscodeSetupOwnerStatus =
  | 'active'
  | 'pending_passcode_setup';

/** Successful callable response (backend `CompleteBusinessOwnerPasscodeSetupResponse`). */
export interface CompleteBusinessOwnerPasscodeSetupResponse {
  businessOwnerId: string;
  businessId: string;
  passcodeSaved: true;
  setupCompletedAt: string;
  ownerStatus: BusinessOwnerPasscodeSetupOwnerStatus;
}

export type BusinessOwnerPasscodeSetupErrorKind =
  | 'invalid_link'
  | 'validation'
  | 'service_unavailable'
  | 'unknown';

export interface BusinessOwnerPasscodeSetupError {
  kind: BusinessOwnerPasscodeSetupErrorKind;
  message: string;
  code?: string;
}
