import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from 'react';
import {
  onAuthStateChanged,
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
import { businessService } from '../services/businessService';
import { organizationService } from '../services/organizationService';
import { getFirebaseAuth, isFirebaseClientConfigured } from '../lib/firebase';
import {
  isForgedSuperAdminStorage,
  mapFirebaseUserToSuperAdminEvaluation,
  restoreNonSuperAdminSessionFromStorage,
  superAdminRejectionMessage,
} from '../auth/superAdminAuth';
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

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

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
            } else {
              // Invalid Super Admin candidate — sign out Firebase; do not elevate.
              await signOut(auth);
              if (
                currentUserRef.current?.authSource === 'firebase' ||
                currentUserRef.current?.role === 'super_admin'
              ) {
                setCurrentUser(null);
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
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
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

      setIsLoading(false);
      return {
        success: false,
        error: 'Invalid email, password, or selected portal.',
      };
    } catch (err) {
      console.error('Login error:', err);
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
      return { success: false, error: 'Invalid email, password, or selected portal.' };
    }
  };

  const logout = async () => {
    const wasFirebase = currentUserRef.current?.authSource === 'firebase' ||
      currentUserRef.current?.role === 'super_admin';

    setCurrentUser(null);
    setSelectedLoginRole(null);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    localStorage.removeItem(AUTH_STORAGE_KEY);

    if (wasFirebase && isFirebaseClientConfigured()) {
      try {
        bypassFirebaseListenerRef.current = true;
        await signOut(getFirebaseAuth());
      } catch (err) {
        console.error('Firebase sign-out failed:', err);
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
