/**
 * Production safety gate for the Management Web App.
 * In production builds: live Firebase Super Admin surfaces (Credit Customer
 * Wallet, Customer Wallets, Business Onboarding + Owner passcode issuance,
 * sa_reads UI paths, and Business Directory), Executive tablet portal, and
 * live Business Owner / Business Admin portals. Demo / mock UI and unfinished
 * financial routes stay blocked.
 *
 * Step 26B inventory (tellerbud-65534): withdrawBusinessOnboardingApplication
 * is live on business_onboarding (deployed Step 25C). Step 26C-FE enables
 * Business Directory (`/super-admin/people/businesses`) for the eight
 * sa_reads Business Directory contracts. Step 26J enables Cash Pickup
 * Requests (`/super-admin/operations/requests`) for the two sa_reads
 * list/getAdminCashPickupRequest contracts (deployed Step 26I). Step 26N
 * enables Walk-In and completed transactions for the eight live sa_reads
 * list/get contracts. Step 26Y enables TellerBud Employees
 * (`/super-admin/people/agents`) and its detail route. Step 27B enables
 * Provinces & Cities in the local production allow-list. Step 27H.1 enables
 * Device Allocation (`/super-admin/configuration/devices`) in the local
 * production allow-list.
 * Super Admin Notifications (`/super-admin/configuration/notifications` and
 * its detail route) are live after the four inbox callables and two
 * Firestore indexes. Shared `/notifications` aliases stay off this list.
 * System Settings (`/super-admin/configuration/settings`) is the live
 * configuration hub. Shared `/settings` aliases stay off this list.
 * Reservation Charges (`/super-admin/transactions/commissions` and
 * `/:recordId`) are live after sa_reads listAdminCharges / getAdminCharge.
 * Shared charges aliases stay off this list.
 * Step 12B.4 enables Business Global Wallets
 * (`/super-admin/wallets/business-agent` and canonical TB-BIZ detail)
 * after listAdminBusinessWallets shipped in tellerbud-65534/us-central1.
 * Demo aliases and mock TB-BWL detail paths stay blocked.
 */

export const PRODUCTION_SUPER_ADMIN_HOME =
  '/super-admin/wallets/credit-customer-wallet' as const;

/**
 * Exact Super Admin path prefixes allowed in production builds.
 * Detail/sub-routes under each prefix are included (e.g. onboarding/:id,
 * customers/:id, vendors/:vendorId, service-modes/:serviceId,
 * business-onboarding/:id/tablet-onboarding for activation,
 * people/businesses/:id for Business Directory detail).
 */
export const PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES = [
  PRODUCTION_SUPER_ADMIN_HOME,
  '/super-admin/wallets/customers',
  '/super-admin/wallets/business-agent',
  '/super-admin/dashboard',
  '/super-admin/operations/requests',
  '/super-admin/operations/booth-receiving-numbers',
  '/super-admin/operations/transaction-verification',
  '/super-admin/walk-in-transactions',
  '/super-admin/transactions/all',
  '/super-admin/transactions/commissions',
  '/super-admin/people/customers',
  '/super-admin/people/agents',
  '/super-admin/people/businesses',
  '/super-admin/people/business-onboarding',
  '/super-admin/configuration/vendors',
  '/super-admin/configuration/vendor-eligibility',
  '/super-admin/configuration/cash-pickup-providers',
  '/super-admin/configuration/service-modes',
  '/super-admin/configuration/revenue-split',
  '/super-admin/configuration/revenue-split-settings',
  '/super-admin/configuration/provinces-cities',
  '/super-admin/configuration/devices',
  '/super-admin/configuration/notifications',
  '/super-admin/configuration/settings',
] as const;

/**
 * Wired Firebase SA routes with no live mock fallback, still blocked in
 * production because required callables are absent on tellerbud-65534
 * (Step 26B inventory). Do not merge into the live allow-list until each
 * route’s full list/detail contract is deployed (see backend
 * STEP26B_SA_OPS_NAMED_FUNCTION_RELEASE_PLAN.md). Cash Pickup Requests
 * moved to PRODUCTION_LIVE after Step 26I function+index release.
 * Walk-In and completed transactions moved to PRODUCTION_LIVE in Step 26N
 * after the eight sa_reads contracts were live (Step 26M).
 * TellerBud Employees moved to PRODUCTION_LIVE in Step 26Y after the six
 * business_onboarding employee contracts were live.
 * Provinces & Cities moved to PRODUCTION_LIVE in Step 27B after the five
 * operating-city contracts were wired to a truthful Super Admin UI.
 * Device Allocation moved to PRODUCTION_LIVE in Step 27H.1 after the seven
 * global-device callables were wired to the Super Admin Device Allocation UI.
 * Super Admin Notifications moved to PRODUCTION_LIVE after
 * list/get/count/mark-read shipped in tellerbud-65534/us-central1.
 */
export const PRODUCTION_DEFERRED_SUPER_ADMIN_PATH_PREFIXES = [] as const;

export const PRODUCTION_ALLOWED_PATH_PREFIXES = [
  '/login',
  ...PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES,
  '/executive',
  '/business-owner',
] as const;

/** True for Vite production builds (`vite build`). */
export function isProductionBuild(): boolean {
  return Boolean(import.meta.env.PROD);
}

/** Demo / mock UI and credentials are only for local development. */
export function isDemoUiEnabled(isProd: boolean = isProductionBuild()): boolean {
  return !isProd;
}

/**
 * Live Business Owner / Business Admin portal entry on /login.
 * Demo credentials remain gated by {@link isDemoUiEnabled}.
 */
export function isBusinessOwnerPortalEnabled(
  _isProd: boolean = isProductionBuild()
): boolean {
  return true;
}

function pathMatchesAllowedPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Paths allowed when the production safety gate is active.
 * Live Owner / BA under `/business-owner`, Executive, login, and the live SA
 * allow-list are permitted. Mock-only Admin URLs and website signup stay blocked.
 */
export function isPathAllowedInProduction(
  pathname: string,
  isProd: boolean = isProductionBuild()
): boolean {
  if (!isProd) {
    return true;
  }

  const path = normalizePath(pathname);

  if (path === '/' || path === '') {
    return true;
  }

  if (path === '/login' || path.startsWith('/login?')) {
    return true;
  }

  if (path === '/executive' || path.startsWith('/executive/')) {
    return true;
  }

  if (path === '/business-owner' || path.startsWith('/business-owner/')) {
    return true;
  }

  if (path === '/super-admin/wallets/ledger') {
    return true;
  }

  if (path === '/super-admin/wallets/business-agent') {
    return true;
  }

  const businessWalletDetail = path.match(
    /^\/super-admin\/wallets\/business-agent\/([^/]+)$/
  );
  if (businessWalletDetail) {
    return /^TB-BIZ-\d{6}$/.test(businessWalletDetail[1] || '');
  }

  for (const prefix of PRODUCTION_LIVE_SUPER_ADMIN_PATH_PREFIXES) {
    if (prefix === '/super-admin/wallets/business-agent') {
      continue;
    }
    if (pathMatchesAllowedPrefix(path, prefix)) {
      return true;
    }
  }

  return false;
}

export function isMockBackedAdminPath(
  pathname: string,
  isProd: boolean = isProductionBuild()
): boolean {
  if (!isProd) {
    return false;
  }
  const path = normalizePath(pathname);
  if (!path.startsWith('/super-admin')) {
    return false;
  }
  return !isPathAllowedInProduction(path, true);
}

export function isBusinessOwnerPath(pathname: string): boolean {
  const path = normalizePath(pathname);
  return (
    path === '/business-owner' ||
    path.startsWith('/business-owner/') ||
    path === '/business-signup' ||
    path.startsWith('/business-signup') ||
    path === '/website/signup' ||
    path === '/website/business-signup'
  );
}

/**
 * Where to send a user after successful auth or when resolving `/`.
 */
export function getPostAuthLandingPath(
  role: 'super_admin' | 'executive' | 'business_owner' | 'business_admin' | string,
  isProd: boolean = isProductionBuild()
): string {
  if (role === 'super_admin') {
    return isProd
      ? PRODUCTION_SUPER_ADMIN_HOME
      : '/super-admin/dashboard';
  }
  if (role === 'executive') {
    return '/executive/assignments';
  }
  if (role === 'business_owner' || role === 'business_admin') {
    return '/business-owner/dashboard';
  }
  return '/login';
}

/**
 * Redirect target when a production user hits a blocked URL.
 */
export function getProductionBlockedRedirect(
  pathname: string,
  isAuthenticatedSuperAdmin: boolean,
  isProd: boolean = isProductionBuild()
): string | null {
  if (!isProd) {
    return null;
  }

  const path = normalizePath(pathname);

  if (isPathAllowedInProduction(path, true)) {
    return null;
  }

  // Website / Management signup flows stay off production hosting.
  if (isBusinessOwnerPath(path)) {
    return '/login';
  }

  if (path.startsWith('/super-admin') || path.startsWith('/')) {
    return isAuthenticatedSuperAdmin
      ? PRODUCTION_SUPER_ADMIN_HOME
      : '/login';
  }

  return '/login';
}

export function assertDemoOperationalActionsAllowed(
  isProd: boolean = isProductionBuild()
): boolean {
  return !isProd;
}

function normalizePath(pathname: string): string {
  if (!pathname) return '/';
  const noQuery = pathname.split('?')[0] || '/';
  if (noQuery.length > 1 && noQuery.endsWith('/')) {
    return noQuery.slice(0, -1);
  }
  return noQuery;
}
