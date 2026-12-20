import { NextResponse } from 'next/server';
import { customerBackend, getCustomerSessionFromCookies } from '@/lib/customer-session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getCustomerSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: 'Silakan masuk terlebih dahulu.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const orders = await customerBackend('customer/orders', {
      method: 'GET',
      headerName: 'X-Customer-Identity',
      claims: { purpose: 'customer', user_id: session.userId },
    });
    return NextResponse.json({ orders }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const status = error.status && error.status < 500 ? error.status : 503;
    return NextResponse.json(
      { message: status === 503 ? 'Layanan restoran tidak tersedia.' : error.message },
      { status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
