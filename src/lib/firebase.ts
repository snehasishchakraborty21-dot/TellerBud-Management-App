import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth } from 'firebase/auth';
import {
  Functions,
  connectFunctionsEmulator,
  getFunctions,
} from 'firebase/functions';

/**
 * Client-only Firebase configuration for project tellerbud-65534.
 * Values come from Vite env (never service-account / privileged keys).
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
    'tellerbud-65534.firebaseapp.com',
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
    'tellerbud-65534',
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
    'tellerbud-65534.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as
    | string
    | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

const FUNCTIONS_REGION = 'us-central1';

let authEmulatorConnected = false;
let functionsEmulatorConnected = false;

function envFlagTrue(value: string | undefined): boolean {
  return String(value || '').toLowerCase() === 'true';
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.appId &&
      firebaseConfig.messagingSenderId &&
      firebaseConfig.projectId
  );
}

export function isAuthEmulatorEnabled(): boolean {
  return (
    import.meta.env.DEV &&
    envFlagTrue(import.meta.env.VITE_USE_FIREBASE_AUTH_EMULATOR)
  );
}

export function isFunctionsEmulatorEnabled(): boolean {
  return (
    import.meta.env.DEV &&
    envFlagTrue(import.meta.env.VITE_USE_FIREBASE_FUNCTIONS_EMULATOR)
  );
}

/** Pure guard: never mix an Auth emulator session with production Functions. */
export function assertAuthEmulatorNotAgainstProductionFunctions(
  authEmulator: boolean,
  functionsEmulator: boolean
): void {
  if (authEmulator && !functionsEmulator) {
    throw new Error(
      'Auth emulator is enabled but Functions emulator is not. Refusing to call production Functions with an emulator Auth session. Set VITE_USE_FIREBASE_FUNCTIONS_EMULATOR=true for local development.'
    );
  }
}

function assertClientConfig(): void {
  if (!isFirebaseClientConfigured()) {
    throw new Error(
      'Firebase client config is incomplete. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID, and VITE_FIREBASE_MESSAGING_SENDER_ID for project tellerbud-65534.'
    );
  }
}

export function getFirebaseApp(): FirebaseApp {
  assertClientConfig();
  if (getApps().length > 0) {
    return getApp();
  }
  return initializeApp({
    apiKey: firebaseConfig.apiKey!,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    storageBucket: firebaseConfig.storageBucket,
    messagingSenderId: firebaseConfig.messagingSenderId!,
    appId: firebaseConfig.appId!,
  });
}

export function getFirebaseAuth(): Auth {
  const auth = getAuth(getFirebaseApp());

  if (isAuthEmulatorEnabled() && !authEmulatorConnected) {
    const host =
      (import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST as string | undefined) ||
      '127.0.0.1:9099';
    connectAuthEmulator(auth, `http://${host}`, { disableWarnings: true });
    // Phone OTP against the Auth emulator does not need production reCAPTCHA.
    auth.settings.appVerificationDisabledForTesting = true;
    authEmulatorConnected = true;
  }

  return auth;
}

/**
 * Callable Functions in us-central1.
 * Refuses Auth-emulator sessions against production Functions.
 */
export function getFirebaseFunctions(): Functions {
  assertClientConfig();

  assertAuthEmulatorNotAgainstProductionFunctions(
    isAuthEmulatorEnabled(),
    isFunctionsEmulatorEnabled()
  );

  const functions = getFunctions(getFirebaseApp(), FUNCTIONS_REGION);

  if (isFunctionsEmulatorEnabled() && !functionsEmulatorConnected) {
    const host =
      (import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST as
        | string
        | undefined) || '127.0.0.1';
    const port = Number(
      import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT || 5001
    );
    connectFunctionsEmulator(functions, host, port);
    functionsEmulatorConnected = true;
  }

  return functions;
}

export function getFirebaseProjectId(): string {
  return firebaseConfig.projectId || 'tellerbud-65534';
}

export function getFunctionsRegion(): string {
  return FUNCTIONS_REGION;
}
