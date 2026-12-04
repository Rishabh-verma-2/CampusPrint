const ACCESS_TOKEN_KEY = 'cp_access_token';
const REFRESH_TOKEN_KEY = 'cp_refresh_token';

// In-memory fallback for environments where storage access throws (e.g., restricted Safari Private Browsing)
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return key === ACCESS_TOKEN_KEY ? memoryAccessToken : memoryRefreshToken;
  }
}

function safeSet(key: string, value: string): void {
  if (key === ACCESS_TOKEN_KEY) memoryAccessToken = value;
  if (key === REFRESH_TOKEN_KEY) memoryRefreshToken = value;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / security errors; memory fallback remains populated
  }
}

function safeRemove(key: string): void {
  if (key === ACCESS_TOKEN_KEY) memoryAccessToken = null;
  if (key === REFRESH_TOKEN_KEY) memoryRefreshToken = null;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function getAccessToken(): string | null {
  return safeGet(ACCESS_TOKEN_KEY) ?? memoryAccessToken;
}

export function getRefreshToken(): string | null {
  return safeGet(REFRESH_TOKEN_KEY) ?? memoryRefreshToken;
}

export function setAuthTokens(tokens?: { accessToken?: string; refreshToken?: string } | null): void {
  if (!tokens) return;
  if (tokens.accessToken) safeSet(ACCESS_TOKEN_KEY, tokens.accessToken);
  if (tokens.refreshToken) safeSet(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export function clearAuthTokens(): void {
  safeRemove(ACCESS_TOKEN_KEY);
  safeRemove(REFRESH_TOKEN_KEY);
}

/**
 * Resolves a backend document path and attaches the Bearer token as a query param
 * for direct browser navigations/tabs where Authorization headers cannot be sent (e.g. Safari ITP).
 */
export function buildAuthenticatedFileUrl(rawUrl?: string | null): string | undefined {
  if (!rawUrl) return undefined;

  const backendHost =
    import.meta.env.VITE_BACKEND_URL ||
    (import.meta.env.VITE_API_BASE_URL
      ? import.meta.env.VITE_API_BASE_URL.replace(/\/api\/?$/, '')
      : '') ||
    (import.meta.env.PROD ? 'https://campusprint-3agy.onrender.com' : '');

  const resolved =
    !rawUrl.startsWith('http') && !rawUrl.startsWith('//')
      ? `${backendHost}${rawUrl}`
      : rawUrl;

  if (resolved.includes('/api/print-jobs/') && !resolved.includes('token=')) {
    const token = getAccessToken();
    if (token) {
      const separator = resolved.includes('?') ? '&' : '?';
      return `${resolved}${separator}token=${encodeURIComponent(token)}`;
    }
  }

  return resolved;
}
