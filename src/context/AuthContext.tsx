import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from 'react';
import {
  ConfirmationResult,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  AuthenticatedUser,
  UserRole,
  AuthContextType,
  AuthLoginResult,
} from '../types/auth';
import {
  emailVerificationInboxMessage,
  requestEmailVerificationForUser,
} from '../auth/emailVerification';
import { mapBusinessAdminAuthError } from '../auth/businessAdminAuth';
import { mapBusinessOwnerAuthError } from '../auth/businessOwnerAuth';
import { businessService } from '../services/businessService';
import { organizationService } from '../services/organizationService';
import {
  resolveBusinessAdminSessionForUser,
  signInBusinessAdminWithPasscode,
} from '../services/businessAdminAuthService';
import {
  resolveBusinessOwnerSessionForUser,
  signInBusinessOwnerWithPasscode,
} from '../services/businessOwnerAuthService';
import { getFirebaseAuth, isFirebaseClientConfigured } from '../lib/firebase';
import {
  isForgedSuperAdminStorage,
  mapFirebaseUserToSuperAdminEvaluation,
  restoreNonSuperAdminSessionFromStorage,
  superAdminRejectionMessage,
} from '../auth/superAdminAuth';
import { resolveFirebaseExecutive } from '../auth/executiveAuth';
import {
  clearRecaptchaVerifier,
  createExecutiveRecaptchaVerifier,
  EXECUTIVE_RECAPTCHA_CONTAINER_ID,
  isValidExecutivePhoneE164,
  mapExecutivePhoneAuthError,
  normalizeExecutivePhoneE164,
  requestExecutivePhoneSignIn,
} from '../auth/executivePhoneAuth';
import {
  attemptDemoBusinessLogin,
  isDemoPasswordAllowed,
} from '../auth/demoBusinessAuth';
import {
  isDemoUiEnabled,
  isProductionBuild,
} from '../config/productionSafety';

const AUTH_STORAGE_KEY = 'tellerbud_auth_user';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function resolveFirebaseSuperAdmin(
  firebaseUser: User
): Promise<ReturnType<typeof mapFirebaseUserToSuperAdminEvaluation>> {
  // Force-refresh ID token so custom claims are current.
  const tokenResult = await firebaseUser.getIdTokenResult(true);
  return mapFirebaseUserToSuperAdminEvaluation(
    firebaseUser,
    tokenResult.claims as Record<string, unknown>
  );
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [selectedLoginRole, setSelectedLoginRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const currentUserRef = useRef<AuthenticatedUser | null>(null);
  const bypassFirebaseListenerRef = useRef(false);
  const executivePhoneConfirmationRef = useRef<ConfirmationResult | null>(null);
  const executiveRecaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const executivePhonePendingRef = useRef(false);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const resetExecutivePhoneSignIn = useCallback(() => {
    executivePhoneConfirmationRef.current = null;
    clearRecaptchaVerifier(executiveRecaptchaVerifierRef.current);
    executiveRecaptchaVerifierRef.current = null;
    executivePhonePendingRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      resetExecutivePhoneSignIn();
    };
  }, [resetExecutivePhoneSignIn]);

  // Restore Business Owner / Admin local sessions only. Never Super Admin from storage.
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    const bootstrap = async () => {
      try {
        // Production: never restore mock/local Business Owner sessions from storage.
        if (isProductionBuild()) {
          sessionStorage.removeItem(AUTH_STORAGE_KEY);
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } else {
          const saved = sessionStorage.getItem(AUTH_STORAGE_KEY);
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              if (isForgedSuperAdminStorage(parsed)) {
                sessionStorage.removeItem(AUTH_STORAGE_KEY);
                localStorage.removeItem(AUTH_STORAGE_KEY);
              } else {
                const restored = restoreNonSuperAdminSessionFromStorage(parsed);
                if (restored && !cancelled) {
                  setCurrentUser(restored);
                } else if (!restored) {
                  sessionStorage.removeItem(AUTH_STORAGE_KEY);
                }
              }
            } catch (e) {
              console.error('Failed to parse saved auth session:', e);
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
            }
          }

          // Also clear any legacy Super Admin payload left in localStorage.
          try {
            const legacy = localStorage.getItem(AUTH_STORAGE_KEY);
            if (legacy) {
              const parsedLegacy = JSON.parse(legacy);
              if (isForgedSuperAdminStorage(parsedLegacy)) {
                localStorage.removeItem(AUTH_STORAGE_KEY);
              }
            }
          } catch {
            localStorage.removeItem(AUTH_STORAGE_KEY);
          }
        }

        if (!isFirebaseClientConfigured()) {
          if (!cancelled) {
            setIsCheckingAuth(false);
          }
          return;
        }

        const auth = getFirebaseAuth();
        unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
          if (bypassFirebaseListenerRef.current) {
            return;
          }

          try {
            if (!firebaseUser) {
              // Drop Firebase-backed Super Admin only; keep local Business Owner sessions.
              if (currentUserRef.current?.authSource === 'firebase') {
                setCurrentUser(null);
              } else if (currentUserRef.current?.role === 'super_admin') {
                setCurrentUser(null);
              }
              return;
            }

            const evaluation = await resolveFirebaseSuperAdmin(firebaseUser);
            if (cancelled) return;

            if (evaluation.ok) {
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              localStorage.removeItem(AUTH_STORAGE_KEY);
              setCurrentUser(evaluation.user);
              return;
            }

            // Not Super Admin — Executive claim is separate from Owner portal.
            const executiveEvaluation =
              await resolveFirebaseExecutive(firebaseUser);
            if (cancelled) return;
            if (executiveEvaluation.ok) {
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              localStorage.removeItem(AUTH_STORAGE_KEY);
              setCurrentUser(executiveEvaluation.user);
              return;
            }

            // Confirm Owner portal access via backend session.
            // Dashboard stays locked until getBusinessOwnerSession succeeds.
            // If Owner session fails, try Business Admin before signing out.
            try {
              const ownerUser =
                await resolveBusinessOwnerSessionForUser(firebaseUser);
              if (cancelled) return;
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              localStorage.removeItem(AUTH_STORAGE_KEY);
              setCurrentUser(ownerUser);
            } catch {
              try {
                const baUser =
                  await resolveBusinessAdminSessionForUser(firebaseUser);
                if (cancelled) return;
                sessionStorage.removeItem(AUTH_STORAGE_KEY);
                localStorage.removeItem(AUTH_STORAGE_KEY);
                setCurrentUser(baUser);
              } catch {
                await signOut(auth);
                if (
                  currentUserRef.current?.authSource === 'firebase' ||
                  currentUserRef.current?.role === 'super_admin' ||
                  currentUserRef.current?.role === 'executive' ||
                  currentUserRef.current?.role === 'business_owner' ||
                  currentUserRef.current?.role === 'business_admin'
                ) {
                  setCurrentUser(null);
                }
              }
            }
          } catch (err) {
            console.error('Firebase auth state resolution failed:', err);
            try {
              await signOut(getFirebaseAuth());
            } catch {
              /* ignore */
            }
            if (
              currentUserRef.current?.authSource === 'firebase' ||
              currentUserRef.current?.role === 'super_admin'
            ) {
              setCurrentUser(null);
            }
          } finally {
            if (!cancelled) {
              setIsCheckingAuth(false);
            }
          }
        });
      } catch (err) {
        console.error('Auth bootstrap failed:', err);
        if (!cancelled) {
          setIsCheckingAuth(false);
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  // Persist Business Owner / Admin sessions only — never Super Admin.
  useEffect(() => {
    if (isCheckingAuth) return;
    try {
      if (currentUser && currentUser.role !== 'super_admin' && currentUser.authSource !== 'firebase') {
        sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(currentUser));
      } else {
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
        if (currentUser?.role === 'super_admin') {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        }
      }
    } catch (e) {
      console.error('Failed to persist auth session:', e);
    }
  }, [currentUser, isCheckingAuth]);

  const loginBusinessPortal = async (
    email: string,
    password: string,
    options?: { expectedRole?: UserRole }
  ): Promise<{ success: boolean; error?: string; roleMismatch?: boolean }> => {
    if (!isDemoUiEnabled()) {
      return {
        success: false,
        error:
          'Business Owner portal sign-in is not available in this environment.',
      };
    }

    const normalizedEmail = email.trim().toLowerCase();
    let authenticatedAccount: AuthenticatedUser | null =
      attemptDemoBusinessLogin(email, password);

    if (!authenticatedAccount) {
      const registeredOwners = businessService.getRegisteredOwnerCredentials();
      const found = registeredOwners.find(
        (o) =>
          o.username.toLowerCase() === normalizedEmail ||
          o.email.toLowerCase() === normalizedEmail
      );

      if (found) {
        let hash = 0;
        for (let i = 0; i < password.length; i++) {
          const char = password.charCodeAt(i);
          hash = (hash << 5) - hash + char;
          hash |= 0;
        }
        const computedHash = `$2b$12$secure.${Math.abs(hash).toString(16).padStart(8, '0')}.tellerbud`;

        if (computedHash === found.passwordHash || isDemoPasswordAllowed(password)) {
          const initials =
            found.ownerFullName
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('') || 'BO';

          authenticatedAccount = {
            uid: found.ownerId,
            fullName: found.ownerFullName,
            email: found.email,
            role: 'business_owner',
            roleLabel: 'Business Owner',
            businessId: found.businessId,
            businessName: found.businessName,
            initials,
            accountStatus: found.status,
            authSource: 'local',
          };
        } else {
          return {
            success: false,
            error: 'Invalid email, password, or selected portal.',
          };
        }
      } else {
        const orgUsers = organizationService.getAllUsers();
        const orgUser = orgUsers.find(
          (u) =>
            u.email.toLowerCase() === normalizedEmail ||
            u.username.toLowerCase() === normalizedEmail ||
            `${u.firstName} ${u.lastName}`.toLowerCase() === normalizedEmail
        );

        if (orgUser && isDemoPasswordAllowed(password)) {
          const fullName = `${orgUser.firstName} ${orgUser.lastName}`.trim();
          const initials =
            `${orgUser.firstName[0] || ''}${orgUser.lastName[0] || ''}`.toUpperCase() ||
            'OU';

          authenticatedAccount = {
            uid: orgUser.id,
            fullName,
            email: orgUser.email,
            role: orgUser.role as UserRole,
            roleLabel:
              orgUser.role === 'business_owner'
                ? 'Business Owner'
                : 'Business Admin',
            businessId: orgUser.businessId,
            businessName: 'Lusaka Central Express Agency',
            initials,
            accountStatus: orgUser.status === 'Active' ? 'Active' : 'Suspended',
            authSource: 'local',
          };
        } else {
          return {
            success: false,
            error: 'Invalid email, password, or selected portal.',
          };
        }
      }
    }

    if (!authenticatedAccount) {
      return {
        success: false,
        error: 'Invalid email, password, or selected portal.',
      };
    }

    if (
      options?.expectedRole &&
      authenticatedAccount.role !== options.expectedRole
    ) {
      return {
        success: false,
        roleMismatch: true,
        error:
          options.expectedRole === 'business_admin'
            ? 'These credentials are not a Business Admin demo account. Choose the matching portal.'
            : 'These credentials do not match the selected portal.',
      };
    }

    // Ensure a lingering Firebase Super Admin session cannot unlock admin routes
    // while a Business Owner is signed in through the local portal.
    if (isFirebaseClientConfigured()) {
      try {
        bypassFirebaseListenerRef.current = true;
        await signOut(getFirebaseAuth());
      } catch {
        /* ignore if Firebase is unavailable during local demo login */
      } finally {
        bypassFirebaseListenerRef.current = false;
      }
    }

    setCurrentUser(authenticatedAccount);
    return { success: true };
  };

  const sendVerificationAndLockPortal = async (
    user: User
  ): Promise<AuthLoginResult> => {
    const auth = getFirebaseAuth();
    const sendResult = await requestEmailVerificationForUser(
      user,
      sendEmailVerification
    );
    // Always sign out — unverified users must not keep a portal session.
    try {
      bypassFirebaseListenerRef.current = true;
      await signOut(auth);
    } finally {
      bypassFirebaseListenerRef.current = false;
    }
    setCurrentUser(null);

    if (sendResult.ok === false) {
      return {
        success: false,
        needsEmailVerification: true,
        error: sendResult.message,
      };
    }

    return {
      success: false,
      needsEmailVerification: true,
      error: emailVerificationInboxMessage(user.email || ''),
    };
  };

  const loginBusinessOwnerFirebase = async (
    email: string,
    passcode: string
  ): Promise<AuthLoginResult> => {
    if (!isFirebaseClientConfigured()) {
      return {
        success: false,
        error:
          'Business Owner sign-in is unavailable until Firebase client configuration is set.',
      };
    }

    try {
      bypassFirebaseListenerRef.current = true;
      // Drop any lingering Super Admin Auth session before Owner custom-token sign-in.
      try {
        await signOut(getFirebaseAuth());
      } catch {
        /* ignore */
      }

      const ownerUser = await signInBusinessOwnerWithPasscode(email, passcode);

      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setCurrentUser(ownerUser);
      return { success: true };
    } catch (err) {
      try {
        await signOut(getFirebaseAuth());
      } catch {
        /* ignore */
      }
      setCurrentUser(null);
      const mapped = mapBusinessOwnerAuthError(err);
      return { success: false, error: mapped.message };
    } finally {
      bypassFirebaseListenerRef.current = false;
    }
  };

  const loginBusinessAdminFirebase = async (
    publicBusinessAdminIdOrStaffId: string,
    passcode: string
  ): Promise<AuthLoginResult> => {
    if (!isFirebaseClientConfigured()) {
      return {
        success: false,
        error:
          'Business Admin sign-in is unavailable until Firebase client configuration is set.',
      };
    }

    try {
      bypassFirebaseListenerRef.current = true;
      // Drop any lingering Firebase Auth session before BA custom-token sign-in.
      try {
        await signOut(getFirebaseAuth());
      } catch {
        /* ignore */
      }

      const baUser = await signInBusinessAdminWithPasscode(
        publicBusinessAdminIdOrStaffId,
        passcode
      );

      // Role + businessId must come from confirmed getBusinessAdminSession only.
      if (
        baUser.role !== 'business_admin' ||
        baUser.authSource !== 'firebase' ||
        !baUser.businessId
      ) {
        try {
          await signOut(getFirebaseAuth());
        } catch {
          /* ignore */
        }
        setCurrentUser(null);
        return {
          success: false,
          error: mapBusinessAdminAuthError({
            kind: 'missing_access',
            message:
              'This account does not have access to the Business Admin portal.',
          }).message,
        };
      }

      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setCurrentUser(baUser);
      return { success: true };
    } catch (err) {
      try {
        await signOut(getFirebaseAuth());
      } catch {
        /* ignore */
      }
      setCurrentUser(null);
      const mapped = mapBusinessAdminAuthError(err);
      return { success: false, error: mapped.message };
    } finally {
      bypassFirebaseListenerRef.current = false;
    }
  };

  const loginSuperAdmin = async (
    email: string,
    password: string
  ): Promise<AuthLoginResult> => {
    if (!isFirebaseClientConfigured()) {
      return {
        success: false,
        error:
          'TellerBud Admin sign-in is unavailable until Firebase client configuration is set.',
      };
    }

    const auth = getFirebaseAuth();
    const credential = await signInWithEmailAndPassword(
      auth,
      email.trim(),
      password
    );

    const evaluation = await resolveFirebaseSuperAdmin(credential.user);
    if (evaluation.ok === false) {
      if (evaluation.reason === 'unverified_email') {
        return sendVerificationAndLockPortal(credential.user);
      }

      const rejectionReason = evaluation.reason;
      await signOut(auth);
      return {
        success: false,
        error: superAdminRejectionMessage(rejectionReason),
      };
    }

    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setCurrentUser(evaluation.user);
    return { success: true };
  };

  const resendEmailVerification = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isFirebaseClientConfigured()) {
      return {
        success: false,
        error:
          'TellerBud Admin sign-in is unavailable until Firebase client configuration is set.',
      };
    }

    const auth = getFirebaseAuth();
    try {
      bypassFirebaseListenerRef.current = true;
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      if (credential.user.emailVerified) {
        await signOut(auth);
        return {
          success: false,
          error: 'This email is already verified. Sign in again to continue.',
        };
      }

      const sendResult = await requestEmailVerificationForUser(
        credential.user,
        sendEmailVerification
      );
      await signOut(auth);
      setCurrentUser(null);

      if (sendResult.ok === false) {
        return { success: false, error: sendResult.message };
      }

      return {
        success: true,
        error: emailVerificationInboxMessage(credential.user.email || email),
      };
    } catch (err) {
      console.error('Resend verification failed:', err);
      try {
        await signOut(auth);
      } catch {
        /* ignore */
      }
      setCurrentUser(null);
      return {
        success: false,
        error: 'Could not resend verification. Check your email and password.',
      };
    } finally {
      bypassFirebaseListenerRef.current = false;
    }
  };

  const login = async (
    email: string,
    password: string,
    portalRole: UserRole
  ): Promise<AuthLoginResult> => {
    setIsLoading(true);

    try {
      if (portalRole === 'super_admin') {
        const result = await loginSuperAdmin(email, password);
        setIsLoading(false);
        return result;
      }

      if (portalRole === 'business_owner') {
        if (isFirebaseClientConfigured()) {
          // Live Owner: application email + six-digit passcode from LoginPage.
          const result = await loginBusinessOwnerFirebase(email, password);
          setIsLoading(false);
          return result;
        }

        if (!isDemoUiEnabled()) {
          setIsLoading(false);
          return {
            success: false,
            error:
              'Business Owner portal sign-in is not available in this environment.',
          };
        }
        const result = await loginBusinessPortal(email, password);
        setIsLoading(false);
        return result;
      }

      if (portalRole === 'business_admin') {
        if (isFirebaseClientConfigured()) {
          // `email` / `password` carry Business Admin ID and passcode from LoginPage.
          const result = await loginBusinessAdminFirebase(email, password);
          setIsLoading(false);
          return result;
        }

        if (!isDemoUiEnabled()) {
          setIsLoading(false);
          return {
            success: false,
            error:
              'Business Admin portal sign-in is not available in this environment.',
          };
        }
        // Demo BA credentials still use the shared business portal login.
        const result = await loginBusinessPortal(email, password, {
          expectedRole: 'business_admin',
        });
        setIsLoading(false);
        return result;
      }

      if (portalRole === 'executive') {
        setIsLoading(false);
        return {
          success: false,
          error:
            'Executive accounts use Firebase phone sign-in. Use Send code / Verify code on the Executive portal.',
        };
      }

      setIsLoading(false);
      return {
        success: false,
        error: 'Invalid email, password, or selected portal.',
      };
    } catch (err) {
      // Do not log credentials, passcodes, SMS codes, or custom tokens.
      console.error('Login error.');
      setIsLoading(false);
      if (portalRole === 'super_admin') {
        try {
          await signOut(getFirebaseAuth());
        } catch {
          /* ignore */
        }
        return {
          success: false,
          error: 'Invalid administrator email or password.',
        };
      }
      if (portalRole === 'business_owner') {
        try {
          if (isFirebaseClientConfigured()) {
            await signOut(getFirebaseAuth());
          }
        } catch {
          /* ignore */
        }
        return {
          success: false,
          error: mapBusinessOwnerAuthError(err).message,
        };
      }
      if (portalRole === 'business_admin') {
        try {
          if (isFirebaseClientConfigured()) {
            await signOut(getFirebaseAuth());
          }
        } catch {
          /* ignore */
        }
        return {
          success: false,
          error: mapBusinessAdminAuthError(err).message,
        };
      }
      return { success: false, error: 'Invalid email, password, or selected portal.' };
    }
  };

  const sendExecutivePhoneCode = async (
    phoneRaw: string,
    recaptchaContainerId: string = EXECUTIVE_RECAPTCHA_CONTAINER_ID
  ): Promise<{ success: boolean; error?: string; phoneE164?: string }> => {
    if (executivePhonePendingRef.current || isLoading) {
      return {
        success: false,
        error: 'A phone sign-in request is already in progress.',
      };
    }

    if (!isFirebaseClientConfigured()) {
      return {
        success: false,
        error:
          'Executive phone sign-in is unavailable until Firebase client configuration is set.',
      };
    }

    const phoneE164 = normalizeExecutivePhoneE164(phoneRaw);
    if (!isValidExecutivePhoneE164(phoneE164)) {
      return {
        success: false,
        error:
          'Enter a valid Zambian mobile number as +260 followed by exactly nine digits.',
      };
    }

    executivePhonePendingRef.current = true;
    setIsLoading(true);

    try {
      const auth = getFirebaseAuth();
      // Drop any lingering session before starting a new phone challenge.
      try {
        bypassFirebaseListenerRef.current = true;
        await signOut(auth);
      } catch {
        /* ignore */
      } finally {
        bypassFirebaseListenerRef.current = false;
      }
      setCurrentUser(null);

      clearRecaptchaVerifier(executiveRecaptchaVerifierRef.current);
      executiveRecaptchaVerifierRef.current = null;
      executivePhoneConfirmationRef.current = null;

      const verifier = createExecutiveRecaptchaVerifier(
        auth,
        recaptchaContainerId
      );
      executiveRecaptchaVerifierRef.current = verifier;

      const confirmation = await requestExecutivePhoneSignIn(
        auth,
        phoneE164,
        verifier
      );
      executivePhoneConfirmationRef.current = confirmation;

      // Invisible reCAPTCHA can be cleared after a successful send; confirmation is kept.
      clearRecaptchaVerifier(executiveRecaptchaVerifierRef.current);
      executiveRecaptchaVerifierRef.current = null;

      return { success: true, phoneE164 };
    } catch (err) {
      clearRecaptchaVerifier(executiveRecaptchaVerifierRef.current);
      executiveRecaptchaVerifierRef.current = null;
      executivePhoneConfirmationRef.current = null;
      // Never log SMS codes or full Auth error payloads that may include them.
      console.error('Executive phone code request failed.');
      return { success: false, error: mapExecutivePhoneAuthError(err) };
    } finally {
      executivePhonePendingRef.current = false;
      setIsLoading(false);
    }
  };

  const verifyExecutivePhoneCode = async (
    smsCode: string
  ): Promise<AuthLoginResult> => {
    if (executivePhonePendingRef.current || isLoading) {
      return {
        success: false,
        error: 'A phone sign-in request is already in progress.',
      };
    }

    const code = smsCode.trim();
    if (!/^\d{6}$/.test(code)) {
      return {
        success: false,
        error: 'Enter the 6-digit verification code from the SMS.',
      };
    }

    const confirmation = executivePhoneConfirmationRef.current;
    if (!confirmation) {
      return {
        success: false,
        error: 'Request a verification code before signing in.',
      };
    }

    if (!isFirebaseClientConfigured()) {
      return {
        success: false,
        error:
          'Executive phone sign-in is unavailable until Firebase client configuration is set.',
      };
    }

    executivePhonePendingRef.current = true;
    setIsLoading(true);

    try {
      bypassFirebaseListenerRef.current = true;
      const credential = await confirmation.confirm(code);
      // Drop confirmation immediately — SMS code must not linger in memory via the ref.
      executivePhoneConfirmationRef.current = null;

      const evaluation = await resolveFirebaseExecutive(credential.user);
      if (evaluation.ok === false) {
        try {
          await signOut(getFirebaseAuth());
        } catch {
          /* ignore */
        }
        setCurrentUser(null);
        return {
          success: false,
          roleMismatch: true,
          error:
            evaluation.message ||
            'This account is not authorised for the Executive tablet portal.',
        };
      }

      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setCurrentUser(evaluation.user);
      return { success: true };
    } catch (err) {
      // Invalid/expired code — keep confirmation so the user can retry the same SMS
      // unless Firebase invalidated the session (mapped errors guide resend).
      const mapped = mapExecutivePhoneAuthError(err);
      if (
        err &&
        typeof err === 'object' &&
        'code' in err &&
        (String((err as { code?: unknown }).code) === 'auth/code-expired' ||
          String((err as { code?: unknown }).code) === 'auth/session-expired' ||
          String((err as { code?: unknown }).code) === 'auth/invalid-verification-id')
      ) {
        executivePhoneConfirmationRef.current = null;
      }
      try {
        // If confirm partially signed in, drop the session.
        if (getFirebaseAuth().currentUser) {
          await signOut(getFirebaseAuth());
        }
      } catch {
        /* ignore */
      }
      setCurrentUser(null);
      console.error('Executive phone code verification failed.');
      return { success: false, error: mapped };
    } finally {
      bypassFirebaseListenerRef.current = false;
      executivePhonePendingRef.current = false;
      setIsLoading(false);
    }
  };

  const logout = async () => {
    // Firebase Super Admin, Executive, and Owner use authSource === 'firebase'.
    const wasFirebase =
      currentUserRef.current?.authSource === 'firebase' ||
      currentUserRef.current?.role === 'super_admin';

    resetExecutivePhoneSignIn();
    setCurrentUser(null);
    setSelectedLoginRole(null);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(AUTH_STORAGE_KEY);

    if (wasFirebase && isFirebaseClientConfigured()) {
      try {
        bypassFirebaseListenerRef.current = true;
        await signOut(getFirebaseAuth());
      } catch (err) {
        console.error('Firebase sign-out failed.');
      } finally {
        bypassFirebaseListenerRef.current = false;
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        selectedLoginRole,
        setSelectedLoginRole,
        login,
        sendExecutivePhoneCode,
        verifyExecutivePhoneCode,
        resetExecutivePhoneSignIn,
        resendEmailVerification,
        logout,
        isLoading,
        isCheckingAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
