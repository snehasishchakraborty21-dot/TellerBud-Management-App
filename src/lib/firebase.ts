import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, connectAuthEmulator, getAuth } from 'firebase/auth';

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

let authEmulatorConnected = false;

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.appId &&
      firebaseConfig.messagingSenderId &&
      firebaseConfig.projectId
  );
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

  const useEmulator =
    import.meta.env.DEV &&
    String(import.meta.env.VITE_USE_FIREBASE_AUTH_EMULATOR || '').toLowerCase() ===
      'true';

  if (useEmulator && !authEmulatorConnected) {
    const host =
      (import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST as string | undefined) ||
      '127.0.0.1:9099';
    connectAuthEmulator(auth, `http://${host}`, { disableWarnings: true });
    authEmulatorConnected = true;
  }

  return auth;
}

export function getFirebaseProjectId(): string {
  return firebaseConfig.projectId || 'tellerbud-65534';
}
