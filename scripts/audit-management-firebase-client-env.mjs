/**
 * Read-only audit of Management App Vite Firebase client env for production.
 * Prints presence/match flags only — never prints API keys, app secrets, or tokens.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_PROJECT = 'tellerbud-65534';
const EXPECTED_AUTH_DOMAIN = 'tellerbud-65534.firebaseapp.com';
const EXPECTED_MESSAGING_SENDER_ID = '1010441940059';
const EXPECTED_APP_ID_SUFFIX = ':web:1914cf94dc6fb5ebea237e';
const EXPECTED_FUNCTIONS_REGION = 'us-central1';

function parseEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function flagTrue(value) {
  return String(value || '').toLowerCase() === 'true';
}

function present(value) {
  return Boolean(value && String(value).trim());
}

/** Optional explicit build env: `node …audit….mjs [.env.production.local]` */
const envArg = process.argv[2];
const envPath = envArg
  ? join(root, envArg)
  : join(root, '.env.local');
const envLocal = parseEnvFile(envPath);
const envExample = parseEnvFile(join(root, '.env.example'));

const projectId = envLocal.VITE_FIREBASE_PROJECT_ID || '';
const authDomain = envLocal.VITE_FIREBASE_AUTH_DOMAIN || '';
const storageBucket = envLocal.VITE_FIREBASE_STORAGE_BUCKET || '';
const messagingSenderId = envLocal.VITE_FIREBASE_MESSAGING_SENDER_ID || '';
const appId = envLocal.VITE_FIREBASE_APP_ID || '';
const authEmu = flagTrue(envLocal.VITE_USE_FIREBASE_AUTH_EMULATOR);
const fnEmu = flagTrue(envLocal.VITE_USE_FIREBASE_FUNCTIONS_EMULATOR);

const storageOk =
  storageBucket === `${EXPECTED_PROJECT}.appspot.com` ||
  storageBucket === `${EXPECTED_PROJECT}.firebasestorage.app`;

const report = {
  source: existsSync(envPath)
    ? envArg || '.env.local'
    : envArg
      ? `missing:${envArg}`
      : 'missing',
  projectIdMatches: projectId === EXPECTED_PROJECT,
  authDomainMatches: authDomain === EXPECTED_AUTH_DOMAIN,
  storageBucketMatchesProject: storageOk,
  messagingSenderIdMatches: messagingSenderId === EXPECTED_MESSAGING_SENDER_ID,
  appIdPresent: present(appId),
  appIdLooksLikeManagementWebApp:
    present(appId) &&
    appId.startsWith(`1:${EXPECTED_MESSAGING_SENDER_ID}`) &&
    appId.endsWith(EXPECTED_APP_ID_SUFFIX),
  apiKeyPresent: present(envLocal.VITE_FIREBASE_API_KEY),
  authEmulatorEnabled: authEmu,
  functionsEmulatorEnabled: fnEmu,
  emulatorsOffForProductionBuild: !authEmu && !fnEmu,
  expectedFunctionsRegionInCode: EXPECTED_FUNCTIONS_REGION,
  exampleDocumentsProject: envExample.VITE_FIREBASE_PROJECT_ID === EXPECTED_PROJECT,
};

const blockers = [];
if (!report.projectIdMatches) blockers.push('VITE_FIREBASE_PROJECT_ID must be tellerbud-65534');
if (!report.authDomainMatches) {
  blockers.push('VITE_FIREBASE_AUTH_DOMAIN must be tellerbud-65534.firebaseapp.com');
}
if (!report.storageBucketMatchesProject) {
  blockers.push('VITE_FIREBASE_STORAGE_BUCKET must belong to tellerbud-65534');
}
if (!report.messagingSenderIdMatches) {
  blockers.push('VITE_FIREBASE_MESSAGING_SENDER_ID mismatch');
}
if (!report.appIdLooksLikeManagementWebApp) {
  blockers.push('VITE_FIREBASE_APP_ID must be the Management Web App id');
}
if (!report.apiKeyPresent) blockers.push('VITE_FIREBASE_API_KEY missing');
if (!report.emulatorsOffForProductionBuild) {
  blockers.push('Auth/Functions emulator flags must be false for production release build');
}

console.log(JSON.stringify({ ok: blockers.length === 0, report, blockers }, null, 2));
process.exit(blockers.length === 0 ? 0 : 1);
