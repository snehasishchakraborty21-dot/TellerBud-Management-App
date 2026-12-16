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

/** Step 24Z dedicated emulator ports (Auth / Functions). */
export const STEP24Z_AUTH_EMULATOR_HOST = '127.0.0.1:9119';
export const STEP24Z_FUNCTIONS_EMULATOR_HOST = '127.0.0.1';
export const STEP24Z_FUNCTIONS_EMULATOR_PORT = 5021;

/**
 * Step 26G Business Directory UI profile — matches
 * `firebase.sa_reads.emulator.json` (Auth 9099 / Functions 5001).
 * Development-only; never used in production builds.
 */
export const STEP26G_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
export const STEP26G_FUNCTIONS_EMULATOR_HOST = '127.0.0.1';
export const STEP26G_FUNCTIONS_EMULATOR_PORT = 5001;

export type DevEmulatorProfileId = 'step24z' | 'step26g';

export const DEV_EMULATOR_PROFILES: Record<
  DevEmulatorProfileId,
  { authHost: string; functionsHost: string; functionsPort: number }
> = {
  step24z: {
    authHost: STEP24Z_AUTH_EMULATOR_HOST,
    functionsHost: STEP24Z_FUNCTIONS_EMULATOR_HOST,
    functionsPort: STEP24Z_FUNCTIONS_EMULATOR_PORT,
  },
  step26g: {
    authHost: STEP26G_AUTH_EMULATOR_HOST,
    functionsHost: STEP26G_FUNCTIONS_EMULATOR_HOST,
    functionsPort: STEP26G_FUNCTIONS_EMULATOR_PORT,
  },
};

function normalizeLoopbackHost(host: string): string {
  return host.trim().toLowerCase().replace('localhost', '127.0.0.1');
}

/**
 * Active DEV emulator profile from `VITE_FIREBASE_EMULATOR_PROFILE`.
 * Defaults to Step 24Z when unset/invalid so existing local setups keep working.
 */
export function resolveDevEmulatorProfile(
  raw: string | undefined = import.meta.env.VITE_FIREBASE_EMULATOR_PROFILE as
    | string
    | undefined
): DevEmulatorProfileId {
  const normalized = String(raw || '')
    .trim()
    .toLowerCase();
  if (normalized === 'step26g' || normalized === '26g') return 'step26g';
  return 'step24z';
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

/**
 * When emulator flags are on, refuse any Auth/Functions host that is not an
 * exact approved loopback profile (Step 24Z or Step 26G). Rejects mixed
 * profile pairs and any production/non-loopback target.
 */
export function assertDevEmulatorHosts(
  authHost: string,
  functionsHost: string,
  functionsPort: number,
  profileId: DevEmulatorProfileId = resolveDevEmulatorProfile()
): void {
  const profile = DEV_EMULATOR_PROFILES[profileId];
  const normalizedAuth = normalizeLoopbackHost(authHost);
  const normalizedFnHost = normalizeLoopbackHost(functionsHost);

  if (!normalizedAuth.startsWith('127.0.0.1:')) {
    throw new Error(
      `Refusing Auth emulator host "${authHost}". Development profiles require loopback 127.0.0.1.`
    );
  }
  if (normalizedFnHost !== '127.0.0.1') {
    throw new Error(
      `Refusing Functions emulator host "${functionsHost}". Development profiles require 127.0.0.1.`
    );
  }

  if (normalizedAuth !== profile.authHost) {
    throw new Error(
      `Refusing Auth emulator host "${authHost}". Profile "${profileId}" requires ${profile.authHost}.`
    );
  }
  if (
    normalizedFnHost !== profile.functionsHost ||
    functionsPort !== profile.functionsPort
  ) {
    throw new Error(
      `Refusing Functions emulator ${functionsHost}:${functionsPort}. Profile "${profileId}" requires ${profile.functionsHost}:${profile.functionsPort}.`
    );
  }

  // Explicit mixed-profile rejection (e.g. 24Z Auth + 26G Functions).
  for (const [otherId, other] of Object.entries(DEV_EMULATOR_PROFILES) as [
    DevEmulatorProfileId,
    (typeof DEV_EMULATOR_PROFILES)[DevEmulatorProfileId],
  ][]) {
    if (otherId === profileId) continue;
    const authMatchesOther = normalizedAuth === other.authHost;
    const fnMatchesOther =
      normalizedFnHost === other.functionsHost &&
      functionsPort === other.functionsPort;
    if (authMatchesOther !== fnMatchesOther) {
      throw new Error(
        `Refusing mixed emulator configuration across profiles "${profileId}" and "${otherId}".`
      );
    }
  }
}

/**
 * @deprecated Prefer {@link assertDevEmulatorHosts}. Kept for Step 24Z call sites/tests.
 */
export function assertStep24ZEmulatorHosts(
  authHost: string,
  functionsHost: string,
  functionsPort: number
): void {
  assertDevEmulatorHosts(authHost, functionsHost, functionsPort, 'step24z');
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

  // Emulator wiring is development-only; Vite DCE drops this block in prod builds
  // so localhost emulator hosts are not referenced from production bundles.
  if (import.meta.env.DEV && isAuthEmulatorEnabled() && !authEmulatorConnected) {
    const profileId = resolveDevEmulatorProfile();
    const profile = DEV_EMULATOR_PROFILES[profileId];
    const host =
      (import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST as string | undefined) ||
      profile.authHost;
    const fnHost =
      (import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST as
        | string
        | undefined) || profile.functionsHost;
    const fnPort = Number(
      import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT ||
        profile.functionsPort
    );
    assertAuthEmulatorNotAgainstProductionFunctions(
      true,
      isFunctionsEmulatorEnabled()
    );
    assertDevEmulatorHosts(host, fnHost, fnPort, profileId);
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

  // Emulator wiring is development-only; Vite DCE drops this block in prod builds.
  if (
    import.meta.env.DEV &&
    isFunctionsEmulatorEnabled() &&
    !functionsEmulatorConnected
  ) {
    const profileId = resolveDevEmulatorProfile();
    const profile = DEV_EMULATOR_PROFILES[profileId];
    const host =
      (import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST as
        | string
        | undefined) || profile.functionsHost;
    const port = Number(
      import.meta.env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT ||
        profile.functionsPort
    );
    const authHost =
      (import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST as string | undefined) ||
      profile.authHost;
    if (isAuthEmulatorEnabled()) {
      assertDevEmulatorHosts(authHost, host, port, profileId);
    } else {
      // Functions-only emulator still must be an approved loopback profile.
      assertDevEmulatorHosts(profile.authHost, host, port, profileId);
    }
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
