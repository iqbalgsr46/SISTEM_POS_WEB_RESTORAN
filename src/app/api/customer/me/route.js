import { NextResponse } from 'next/server';
import {
  CUSTOMER_COOKIE_NAME,
  customerBackend,
  customerCookieOptions,
  getCustomerSessionFromCookies,
} from '@/lib/customer-session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getCustomerSessionFromCookies();
  if (!session) {
    return NextResponse.json({ customer: null }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const customer = await customerBackend('customer/me', {
      method: 'GET',
      headerName: 'X-Customer-Identity',
      claims: { purpose: 'customer', user_id: session.userId },
    });
    return NextResponse.json({ customer }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error.status === 401 || error.status === 403 || error.status === 404) {
      const response = NextResponse.json({ customer: null }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
      response.cookies.set(CUSTOMER_COOKIE_NAME, '', customerCookieOptions(0));
      return response;
    }
    return NextResponse.json(
      { customer: null, message: 'Layanan restoran tidak tersedia.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
