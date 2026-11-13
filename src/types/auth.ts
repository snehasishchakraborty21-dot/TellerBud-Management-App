export type UserRole =
  | 'super_admin'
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
