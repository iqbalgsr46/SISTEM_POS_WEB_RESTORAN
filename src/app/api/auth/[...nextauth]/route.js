import { timingSafeEqual } from 'node:crypto';
import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import {
  CUSTOMER_OAUTH_COOKIE_NAME,
  verifyCustomerOAuthCookieValue,
} from '@/lib/customer-session';
import { GET as handleCustomerGoogleCallback } from '@/app/api/customer/google/callback/route';

export const dynamic = 'force-dynamic';

const handler = NextAuth(authOptions);

function readCookie(request, name) {
  const direct = request.cookies?.get?.(name)?.value;
  if (direct) return direct;
  const header = request.headers?.get?.('cookie') || '';
  if (!header) return '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return '';
}

function isMatchingCustomerOAuthCallback(request) {
  try {
    const url = new URL(request.url);
    if (url.pathname !== '/api/auth/callback/google') return false;
    const state = url.searchParams.get('state') || '';
    const rawCookie = readCookie(request, CUSTOMER_OAUTH_COOKIE_NAME);
    const saved = rawCookie ? verifyCustomerOAuthCookieValue(rawCookie) : null;
    const matched = Boolean(
      state &&
      saved?.state &&
      state.length === saved.state.length &&
      timingSafeEqual(Buffer.from(state), Buffer.from(saved.state))
    );
    if (!matched && rawCookie) {
      console.warn('[customer-oauth-dispatch] cookie present but state mismatch', {
        hasState: Boolean(state),
        verified: Boolean(saved),
      });
    }
    return matched;
  } catch (err) {
    console.warn('[customer-oauth-dispatch] check failed', err?.message || err);
    return false;
  }
}

export async function GET(request, context) {
  if (isMatchingCustomerOAuthCallback(request)) {
    return handleCustomerGoogleCallback(request);
  }
  return handler(request, context);
}

export { handler as POST };
