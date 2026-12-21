import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { signIdentity } from './staff-auth-core.mjs';

export const CUSTOMER_COOKIE_NAME = 'elon_customer_session';
export const CUSTOMER_OAUTH_COOKIE_NAME = 'elon_customer_oauth';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const OAUTH_TTL_SECONDS = 10 * 60;

function getSessionSecret() {
  const secret = process.env.CUSTOMER_SESSION_SECRET || process.env.NEXTAUTH_SECRET || process.env.STAFF_PROXY_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('Customer session secret missing');
  }
  return secret;
}

export function createCustomerCookieValue(user) {
  const secret = getSessionSecret();
  const payload = Buffer.from(
    JSON.stringify({
      userId: Number(user.id),
      role: 'CUSTOMER',
      exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    })
  ).toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyCustomerCookieValue(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  try {
    const secret = getSessionSecret();
    const expected = createHmac('sha256', secret).update(parts[0]).digest('base64url');
    const a = Buffer.from(parts[1]);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (
      !payload ||
      typeof payload.userId !== 'number' ||
      !Number.isInteger(payload.userId) ||
      payload.userId <= 0 ||
      payload.role !== 'CUSTOMER' ||
      typeof payload.exp !== 'number' ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { userId: payload.userId, role: 'CUSTOMER' };
  } catch {
    return null;
  }
}

export function getCustomerSessionFromCookies() {
  try {
    const store = cookies();
    const raw = store.get(CUSTOMER_COOKIE_NAME)?.value;
    return verifyCustomerCookieValue(raw);
  } catch {
    return null;
  }
}

export function customerCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  const isHttps = (process.env.NEXTAUTH_URL || '').startsWith('https://');
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: isHttps,
    maxAge,
  };
}

export async function customerBackend(resource, { method = 'GET', body = '', claims, headerName = 'X-Staff-Identity' } = {}) {
  const base = process.env.LARAVEL_API_URL || 'http://127.0.0.1:8010/api';
  const url = new URL(`${base.replace(/\/$/, '')}/${resource}`);
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (claims) {
    headers[headerName] = signIdentity(
      process.env.STAFF_PROXY_SECRET,
      method,
      url.pathname + url.search,
      body,
      claims
    );
  }
  const response = await fetch(url, {
    method,
    headers,
    body: ['GET', 'HEAD'].includes(method) ? undefined : body,
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || 'Permintaan ditolak.');
    error.status = response.status;
    if (response.status === 422 && data.errors && typeof data.errors === 'object') {
      error.errors = data.errors;
    }
    throw error;
  }
  return data;
}

export function createCustomerOAuthCookieValue({ state, verifier, next }) {
  const secret = getSessionSecret();
  const payload = Buffer.from(
    JSON.stringify({
      state,
      verifier,
      next,
      exp: Math.floor(Date.now() / 1000) + OAUTH_TTL_SECONDS,
    })
  ).toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyCustomerOAuthCookieValue(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  try {
    const secret = getSessionSecret();
    const expected = createHmac('sha256', secret).update(parts[0]).digest('base64url');
    const a = Buffer.from(parts[1]);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (
      !payload ||
      typeof payload.state !== 'string' ||
      typeof payload.verifier !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return {
      state: payload.state,
      verifier: payload.verifier,
      next: typeof payload.next === 'string' ? payload.next : '/takeaway',
    };
  } catch {
    return null;
  }
}

export function getCustomerOAuthRedirectUri(request) {
  const baseOrigin = new URL(process.env.NEXTAUTH_URL || request.url).origin;
  // Reuse the already-registered Google OAuth callback URI; [...nextauth] dispatches
  // back to the isolated customer callback handler when elon_customer_oauth state matches.
  return `${baseOrigin}/api/auth/callback/google`;
}

export function getCustomerBaseOrigin(request) {
  return new URL(process.env.NEXTAUTH_URL || request.url).origin;
}

export function validateSameOrigin(request) {
  const url = new URL(request.url);
  const expected = new URL(process.env.NEXTAUTH_URL || url.origin).origin;
  return request.headers.get('origin') === expected;
}
