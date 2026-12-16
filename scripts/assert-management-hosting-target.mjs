/**
 * Pre-deploy guard: refuse Hosting configs that could touch the default
 * Firebase Hosting site (tellerbud-65534). Step 24A — dedicated Management
 * App site only. Does not create sites or deploy.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_SITE_ID = 'tellerbud-65534';
const REQUIRED_SITE_ID = 'tellerbud-management';

const firebaseJson = JSON.parse(
  readFileSync(join(root, 'firebase.json'), 'utf8')
);
const hosting = firebaseJson.hosting;

const configs = Array.isArray(hosting) ? hosting : hosting ? [hosting] : [];
if (configs.length === 0) {
  console.error('assert-management-hosting-target: no hosting block in firebase.json');
  process.exit(1);
}

for (const cfg of configs) {
  const site = typeof cfg?.site === 'string' ? cfg.site.trim() : '';
  const target = typeof cfg?.target === 'string' ? cfg.target.trim() : '';

  if (!site && target) {
    console.error(
      'assert-management-hosting-target: hosting.target is set without an explicit site id; refuse ambiguous deploy.'
    );
    process.exit(1);
  }

  if (!site) {
    console.error(
      'assert-management-hosting-target: hosting.site is required and must be the dedicated Management App site.'
    );
    process.exit(1);
  }

  if (site === DEFAULT_SITE_ID) {
    console.error(
      `assert-management-hosting-target: refusing default Hosting site "${DEFAULT_SITE_ID}". Use "${REQUIRED_SITE_ID}" only.`
    );
    process.exit(1);
  }

  if (site !== REQUIRED_SITE_ID) {
    console.error(
      `assert-management-hosting-target: unexpected hosting.site "${site}". Expected "${REQUIRED_SITE_ID}".`
    );
    process.exit(1);
  }

  if (cfg.public !== 'dist') {
    console.error(
      `assert-management-hosting-target: hosting.public must be "dist" (got ${JSON.stringify(cfg.public)}).`
    );
    process.exit(1);
  }

  const rewrites = Array.isArray(cfg.rewrites) ? cfg.rewrites : [];
  const spa = rewrites.some(
    (r) => r && r.source === '**' && r.destination === '/index.html'
  );
  if (!spa) {
    console.error(
      'assert-management-hosting-target: missing SPA rewrite { source: "**", destination: "/index.html" }.'
    );
    process.exit(1);
  }
}

console.log(
  `assert-management-hosting-target: ok — dedicated site "${REQUIRED_SITE_ID}" only; default "${DEFAULT_SITE_ID}" untouched.`
);
