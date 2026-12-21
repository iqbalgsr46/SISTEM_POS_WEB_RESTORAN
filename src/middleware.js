import { NextResponse } from 'next/server';

const CANONICAL_VERCEL_HOST = 'sistem-pos-web-restoran.vercel.app';
const CANONICAL_CUSTOM_HOST = 'mieelonmusk.my.id';

export function middleware(request) {
  if (process.env.VERCEL_ENV !== 'production') {
    return NextResponse.next();
  }

  const rawHost =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.hostname;
  const host = String(rawHost || '').split(',')[0].trim().split(':')[0].toLowerCase();

  let targetHost = null;
  if (host === `www.${CANONICAL_CUSTOM_HOST}`) {
    targetHost = CANONICAL_CUSTOM_HOST;
  } else if (host.endsWith('.vercel.app') && host !== CANONICAL_VERCEL_HOST) {
    targetHost = CANONICAL_VERCEL_HOST;
  }

  if (!targetHost) {
    return NextResponse.next();
  }

  const destination = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${targetHost}`);
  return NextResponse.redirect(destination, 308);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|images/|fonts/).*)'],
};
