/** Typed EDUVANCE AI API Client with automatic JWT refresh and SSE/WebSocket helpers */

const rawApiHost = ((import.meta.env.VITE_API_HOST as string | undefined) || '').trim();
const resolvedHostOrigin = rawApiHost
  ? rawApiHost.startsWith('http://') || rawApiHost.startsWith('https://')
    ? rawApiHost
    : rawApiHost.includes('localhost') || rawApiHost.startsWith('127.')
      ? `http://${rawApiHost}`
      : `https://${rawApiHost}`
  : '';

const rawApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || resolvedHostOrigin;
export const API_BASE = rawApiBase.replace(/\/$/, '');

const rawWsBase =
  (import.meta.env.VITE_WS_BASE_URL as string | undefined) ||
  (resolvedHostOrigin ? resolvedHostOrigin.replace(/^http/, 'ws') : '');
export const WS_BASE = rawWsBase
  ? rawWsBase.replace(/\/$/, '')
  : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

const ACCESS_KEY = 'eduvance_access_token';
const REFRESH_KEY = 'eduvance_refresh_token';

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function setTokens(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function tryRefreshToken(): Promise<string | null> {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;
  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) {
      clearTokens();
      return null;
    }
    const data = await res.json();
    setTokens(data.access_token, data.refresh_token);
    return data.access_token;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && retryOn401) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, options, false);
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errJson = await res.json();
      detail = errJson.detail || JSON.stringify(errJson);
    } catch {
      detail = res.statusText || detail;
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
