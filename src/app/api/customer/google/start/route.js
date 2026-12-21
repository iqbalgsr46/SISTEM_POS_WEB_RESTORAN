import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  CUSTOMER_OAUTH_COOKIE_NAME,
  createCustomerOAuthCookieValue,
  customerCookieOptions,
  getCustomerBaseOrigin,
  getCustomerOAuthRedirectUri,
} from '@/lib/customer-session';
import { safeNextUrl } from '@/lib/safe-next-url';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const baseOrigin = getCustomerBaseOrigin(request);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(new URL('/login?error=config', baseOrigin));
  }

  const next = safeNextUrl(url.searchParams.get('next'), '/takeaway');
  const state = randomBytes(32).toString('hex');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');

  const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleAuthUrl.searchParams.set('client_id', clientId);
  googleAuthUrl.searchParams.set('redirect_uri', getCustomerOAuthRedirectUri(request));
  googleAuthUrl.searchParams.set('response_type', 'code');
  googleAuthUrl.searchParams.set('scope', 'openid email profile');
  googleAuthUrl.searchParams.set('state', state);
  googleAuthUrl.searchParams.set('code_challenge', challenge);
  googleAuthUrl.searchParams.set('code_challenge_method', 'S256');
  googleAuthUrl.searchParams.set('prompt', 'select_account');

  const response = NextResponse.redirect(googleAuthUrl.toString());
  response.cookies.set(
    CUSTOMER_OAUTH_COOKIE_NAME,
    createCustomerOAuthCookieValue({ state, verifier, next }),
    customerCookieOptions(10 * 60)
  );
  return response;
}
