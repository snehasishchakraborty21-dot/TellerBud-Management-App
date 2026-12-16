/**
 * Post-login destination for Executive portal.
 * Only internal `/executive` paths are restored from `location.state.from`.
 */
export function resolveExecutivePostLoginPath(from: unknown): string {
  const defaultPath = '/executive/assignments';
  if (!from || typeof from !== 'object') return defaultPath;

  const candidate = from as { pathname?: unknown; search?: unknown };
  const pathname =
    typeof candidate.pathname === 'string' ? candidate.pathname.trim() : '';
  if (!pathname) return defaultPath;

  if (pathname === '/executive' || pathname.startsWith('/executive/')) {
    const search =
      typeof candidate.search === 'string' && candidate.search.startsWith('?')
        ? candidate.search
        : '';
    return `${pathname}${search}`;
  }

  return defaultPath;
}

export function isInternalExecutivePath(pathname: string): boolean {
  const path = pathname.trim();
  return path === '/executive' || path.startsWith('/executive/');
}
