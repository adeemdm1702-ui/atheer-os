import { auth } from './firebase.ts';

// Held strictly in JS/React memory (never persisted to localStorage)
let demoBearerToken: string | null = null;

export function setDemoToken(token: string | null) {
  demoBearerToken = token;
}

export function getDemoToken(): string | null {
  return demoBearerToken;
}

async function getActiveBearerToken(): Promise<string | null> {
  if (demoBearerToken) return demoBearerToken;
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export async function apiRequest<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = await getActiveBearerToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function publicRequest<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

// Isolated in-memory token for external student/trainee/parent portals
let externalBearerToken: string | null = null;

export function setExternalToken(token: string | null) {
  externalBearerToken = token;
}

export function getExternalToken(): string | null {
  return externalBearerToken;
}

export async function portalRequest<T = any>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (externalBearerToken) {
    headers.set('Authorization', `Bearer ${externalBearerToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

