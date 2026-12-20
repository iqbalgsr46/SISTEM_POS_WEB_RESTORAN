import { NextResponse } from 'next/server';
import { CUSTOMER_COOKIE_NAME, customerCookieOptions, validateSameOrigin } from '@/lib/customer-session';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!validateSameOrigin(request)) {
    return NextResponse.json({ message: 'Origin rejected' }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  response.cookies.set(CUSTOMER_COOKIE_NAME, '', customerCookieOptions(0));
  return response;
}
