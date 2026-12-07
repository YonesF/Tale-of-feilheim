const rawBase = import.meta.env.BASE_URL ?? '/';

export const BASE_PREFIX = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');

/** The portfolio website the game came from. The panels' "Open in portfolio" buttons open it in a new tab. */
export const PORTFOLIO_URL = 'https://yonesf.github.io/Portfolio/';

/** Prefixes a root-relative path with the configured Vite base path. */
export function withBase(path: string): string {
  if (!path.startsWith('/')) return path;
  if (BASE_PREFIX && (path === BASE_PREFIX || path.startsWith(`${BASE_PREFIX}/`))) return path;
  return `${BASE_PREFIX}${path}`;
}
