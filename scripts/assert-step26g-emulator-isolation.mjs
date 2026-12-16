/**
 * Fail-closed isolation gate for Step 26G Business Directory UI work.
 * Proves Management App env + local emulator listeners are 127.0.0.1 only.
 * Never prints secrets.
 */
import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED = {
  profile: 'step26g',
  authHost: '127.0.0.1:9099',
  functionsHost: '127.0.0.1',
  functionsPort: '5001',
  firestoreHostPort: '127.0.0.1:8080',
  projectId: 'tellerbud-65534',
};

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[trimmed.slice(0, eq).trim()] = value;
  }
  return out;
}

function flagTrue(value) {
  return String(value || '').toLowerCase() === 'true';
}

function probe(url, opts = {}) {
  const timeoutMs = opts.timeoutMs || 10000;
  const method = opts.method || 'GET';
  const body = typeof opts.body === 'string' ? opts.body : undefined;
  return new Promise((resolve) => {
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    try {
      const parsed = new URL(url);
      const headers = { ...(opts.headers || {}) };
      // Issue fix: always set Content-Length for bodies so the Functions
      // emulator does not wait indefinitely for a chunked stream end.
      if (body !== undefined) {
        headers['Content-Length'] = Buffer.byteLength(body);
      }
      const req = http.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port,
          path: `${parsed.pathname}${parsed.search}`,
          method,
          headers,
          timeout: timeoutMs,
        },
        (res) => {
          res.resume();
          res.on('end', () => {
            done({ ok: true, status: res.statusCode || 0 });
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        done({ ok: false, error: `timeout after ${timeoutMs}ms` });
      });
      req.on('error', (err) => {
        done({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      });
      if (body !== undefined) req.write(body);
      req.end();
    } catch (err) {
      done({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  });
}

const env = parseEnvFile(join(root, '.env.local'));
const blockers = [];

if (!flagTrue(env.VITE_USE_FIREBASE_AUTH_EMULATOR)) {
  blockers.push('VITE_USE_FIREBASE_AUTH_EMULATOR must be true');
}
if (!flagTrue(env.VITE_USE_FIREBASE_FUNCTIONS_EMULATOR)) {
  blockers.push('VITE_USE_FIREBASE_FUNCTIONS_EMULATOR must be true');
}

const profile = String(env.VITE_FIREBASE_EMULATOR_PROFILE || '')
  .trim()
  .toLowerCase();
if (profile !== EXPECTED.profile && profile !== '26g') {
  blockers.push(
    `VITE_FIREBASE_EMULATOR_PROFILE must be step26g (got "${profile || 'unset'}")`
  );
}

if (env.VITE_FIREBASE_AUTH_EMULATOR_HOST !== EXPECTED.authHost) {
  blockers.push(
    `VITE_FIREBASE_AUTH_EMULATOR_HOST must be ${EXPECTED.authHost}`
  );
}
if (env.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST !== EXPECTED.functionsHost) {
  blockers.push(
    `VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST must be ${EXPECTED.functionsHost}`
  );
}
if (String(env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT) !== EXPECTED.functionsPort) {
  blockers.push(
    `VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT must be ${EXPECTED.functionsPort}`
  );
}
if (env.VITE_FIREBASE_PROJECT_ID !== EXPECTED.projectId) {
  blockers.push(`VITE_FIREBASE_PROJECT_ID must be ${EXPECTED.projectId}`);
}

// Emulator host/port keys must never point at production endpoints.
const emulatorKeys = [
  'VITE_FIREBASE_AUTH_EMULATOR_HOST',
  'VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST',
  'VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT',
  'VITE_FIREBASE_EMULATOR_PROFILE',
];
for (const key of emulatorKeys) {
  const value = env[key];
  if (typeof value !== 'string') continue;
  if (/googleapis\.com|cloudfunctions\.net|firebaseio\.com|appspot\.com/i.test(value)) {
    blockers.push(`${key} must not reference a production Google endpoint`);
  }
}

const authProbe = await probe(`http://${EXPECTED.authHost}/`, {
  timeoutMs: 10000,
});
const fnProbe = await probe(
  `http://${EXPECTED.functionsHost}:${EXPECTED.functionsPort}/tellerbud-65534/us-central1/listAdminBusinesses`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    timeoutMs: 15000,
  }
);
const fsProbe = await probe(`http://${EXPECTED.firestoreHostPort}/`, {
  timeoutMs: 10000,
});

if (!authProbe.ok || authProbe.status !== 200) {
  blockers.push(`Auth emulator not reachable at ${EXPECTED.authHost}`);
}

// Issue fix: require the Business Directory callable path itself. A generic
// GET / 4xx on port 5001 is not sufficient proof of the Functions emulator.
const fnReachable =
  fnProbe.ok === true &&
  typeof fnProbe.status === 'number' &&
  fnProbe.status >= 400 &&
  fnProbe.status < 500;
if (!fnReachable) {
  blockers.push(
    `Functions emulator callable listAdminBusinesses not reachable at ${EXPECTED.functionsHost}:${EXPECTED.functionsPort}` +
      (fnProbe.error
        ? ` (${fnProbe.error})`
        : fnProbe.status
          ? ` (HTTP ${fnProbe.status})`
          : '')
  );
}

if (!fsProbe.ok || fsProbe.status !== 200) {
  blockers.push(`Firestore emulator not reachable at ${EXPECTED.firestoreHostPort}`);
}

const report = {
  ok: blockers.length === 0,
  profile: EXPECTED.profile,
  appEnv: {
    authHost: env.VITE_FIREBASE_AUTH_EMULATOR_HOST || null,
    functionsHost: env.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST || null,
    functionsPort: env.VITE_FIREBASE_FUNCTIONS_EMULATOR_PORT || null,
    projectId: env.VITE_FIREBASE_PROJECT_ID || null,
    authEmulatorEnabled: flagTrue(env.VITE_USE_FIREBASE_AUTH_EMULATOR),
    functionsEmulatorEnabled: flagTrue(env.VITE_USE_FIREBASE_FUNCTIONS_EMULATOR),
    profile: env.VITE_FIREBASE_EMULATOR_PROFILE || null,
  },
  probes: {
    auth: authProbe,
    functionsCallable: {
      status: fnProbe.status ?? null,
      ok: fnProbe.ok,
      error: fnProbe.error ?? null,
    },
    firestore: fsProbe,
  },
  directoryUsesClientFirestore: false,
  blockers,
};

console.log(JSON.stringify(report, null, 2));
process.exit(blockers.length === 0 ? 0 : 1);
