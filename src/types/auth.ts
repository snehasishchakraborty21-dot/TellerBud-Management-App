export type UserRole =
  | 'super_admin'
  | 'executive'
  | 'business_owner'
  | 'business_admin'
  | 'agent'
  | 'auditor';

/** Where the authenticated session originated. Super Admin must be Firebase. */
export type AuthSource = 'firebase' | 'local';

export interface AuthenticatedUser {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  businessId?: string;
  businessName?: string;
  /** Stable Owner ID from backend session (e.g. TB-BOO-…); never a secret. */
  businessOwnerId?: string;
  /** Stable Business Admin public ID from backend session (e.g. TB-BAD-…); never a secret. */
  businessAdminId?: string;
  initials: string;
  accountStatus: 'Active' | 'Suspended' | 'Pending';
  authSource?: AuthSource;
}

export interface AuthLoginResult {
  success: boolean;
  error?: string;
  roleMismatch?: boolean;
  /** True when credentials were valid but emailVerified is still false. Portal stays locked. */
  needsEmailVerification?: boolean;
}

export interface AuthContextType {
  currentUser: AuthenticatedUser | null;
  selectedLoginRole: UserRole | null;
  setSelectedLoginRole: (role: UserRole | null) => void;
  login: (
    email: string,
    password: string,
    portalRole: UserRole
  ) => Promise<AuthLoginResult>;
  /**
   * Executive portal: send Firebase phone OTP (+260 + 9 digits).
   * Stores ConfirmationResult in memory only — never persists SMS codes.
   */
  sendExecutivePhoneCode: (
    phoneRaw: string,
    recaptchaContainerId?: string
  ) => Promise<{ success: boolean; error?: string; phoneE164?: string }>;
  /**
   * Executive portal: confirm SMS code, then require tellerbudRole === "executive".
   * Ends the Firebase session when the claim is missing.
   */
  verifyExecutivePhoneCode: (smsCode: string) => Promise<AuthLoginResult>;
  /** Clears pending phone OTP challenge and disposes reCAPTCHA for retry / navigation. */
  resetExecutivePhoneSignIn: () => void;
  /**
   * Signs in briefly to call Firebase sendEmailVerification, then signs out.
   * Never grants Super Admin access.
   */
  resendEmailVerification: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isLoading: boolean;
  isCheckingAuth: boolean;
}
