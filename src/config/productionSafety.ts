/**
 * Production safety gate for the Management Web App.
 * In production builds, only Firebase Super Admin + live Credit Customer Wallet are available.
 */

export const PRODUCTION_SUPER_ADMIN_HOME =
  '/super-admin/wallets/credit-customer-wallet' as const;

export const PRODUCTION_ALLOWED_PATH_PREFIXES = [
  '/login',
  PRODUCTION_SUPER_ADMIN_HOME,
] as const;

/** True for Vite production builds (`vite build`). */
export function isProductionBuild(): boolean {
  return Boolean(import.meta.env.PROD);
}

/** Demo / mock UI and credentials are only for local development. */
export function isDemoUiEnabled(isProd: boolean = isProductionBuild()): boolean {
  return !isProd;
}

export function isBusinessOwnerPortalEnabled(
  isProd: boolean = isProductionBuild()
): boolean {
  return !isProd;
}

/**
 * Paths allowed when the production safety gate is active.
 * Exact match for credit wallet; `/login` and root handled separately by redirects.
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

  if (
    path === PRODUCTION_SUPER_ADMIN_HOME ||
    path.startsWith(`${PRODUCTION_SUPER_ADMIN_HOME}/`)
  ) {
    return true;
  }

  if (path === '/executive' || path.startsWith('/executive/')) {
    return true;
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
  if (isProd) {
    return '/login';
  }
  return '/business-owner/dashboard';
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
