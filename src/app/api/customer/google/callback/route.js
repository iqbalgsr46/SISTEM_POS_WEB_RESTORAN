import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  CUSTOMER_COOKIE_NAME,
  CUSTOMER_OAUTH_COOKIE_NAME,
  createCustomerCookieValue,
  customerBackend,
  customerCookieOptions,
  getCustomerBaseOrigin,
  getCustomerOAuthRedirectUri,
  verifyCustomerOAuthCookieValue,
} from '@/lib/customer-session';
import { safeNextUrl } from '@/lib/safe-next-url';

export const dynamic = 'force-dynamic';

function redirectWithClearOAuth(targetUrl) {
  const response = NextResponse.redirect(targetUrl);
  response.cookies.set(CUSTOMER_OAUTH_COOKIE_NAME, '', customerCookieOptions(0));
  return response;
}

export async function GET(request) {
  const url = new URL(request.url);
  const baseOrigin = getCustomerBaseOrigin(request);
  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    return redirectWithClearOAuth(new URL('/login?error=cancelled', baseOrigin));
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const rawOAuthCookie = request.cookies.get(CUSTOMER_OAUTH_COOKIE_NAME)?.value;
  const saved = verifyCustomerOAuthCookieValue(rawOAuthCookie);

  if (!code || !state || !saved) {
    return redirectWithClearOAuth(new URL('/login?error=invalid_state', baseOrigin));
  }

  const stateA = Buffer.from(state);
  const stateB = Buffer.from(saved.state);
  if (stateA.length !== stateB.length || !timingSafeEqual(stateA, stateB)) {
    return redirectWithClearOAuth(new URL('/login?error=invalid_state', baseOrigin));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return redirectWithClearOAuth(new URL('/login?error=config', baseOrigin));
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getCustomerOAuthRedirectUri(request),
        grant_type: 'authorization_code',
        code_verifier: saved.verifier,
      }).toString(),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });

    if (!tokenRes.ok) {
      return redirectWithClearOAuth(new URL('/login?error=token_exchange', baseOrigin));
    }

    const tokens = await tokenRes.json();
    if (!tokens?.access_token) {
      return redirectWithClearOAuth(new URL('/login?error=token_exchange', baseOrigin));
    }

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });

    if (!profileRes.ok) {
      return redirectWithClearOAuth(new URL('/login?error=profile', baseOrigin));
    }

    const profile = await profileRes.json();
    if (!profile?.sub || !profile?.email || profile?.email_verified !== true) {
      return redirectWithClearOAuth(new URL('/login?error=unverified_email', baseOrigin));
    }

    const customer = await customerBackend('customer/google', {
      method: 'POST',
      body: JSON.stringify({
        sub: profile.sub,
        email: profile.email,
        email_verified: true,
        name: profile.name || profile.email,
        picture: typeof profile.picture === 'string' && profile.picture.startsWith('https://') ? profile.picture : null,
      }),
      claims: { purpose: 'customer_auth' },
    });

    const destination = new URL(safeNextUrl(saved.next, '/takeaway'), baseOrigin);
    const response = redirectWithClearOAuth(destination);
    response.cookies.set(CUSTOMER_COOKIE_NAME, createCustomerCookieValue(customer), customerCookieOptions());
    return response;
  } catch (error) {
    const codeName = error?.status === 403 ? 'forbidden' : 'server';
    return redirectWithClearOAuth(new URL(`/login?error=${codeName}`, baseOrigin));
  }
}
