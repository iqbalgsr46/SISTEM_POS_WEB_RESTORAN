import { NextResponse } from 'next/server';
import {
  customerBackend,
  getCustomerSessionFromCookies,
  validateSameOrigin,
} from '@/lib/customer-session';

export const dynamic = 'force-dynamic';

export async function PATCH(request) {
  if (!validateSameOrigin(request)) {
    return NextResponse.json({ message: 'Origin rejected' }, { status: 403 });
  }

  const session = getCustomerSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: 'Silakan masuk terlebih dahulu.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }

  let input;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ message: 'Data profil tidak valid.' }, { status: 400 });
  }

  // Hanya kirim field yang boleh diubah pelanggan.
  const payload = JSON.stringify({
    name: input?.name ?? '',
    phone: input?.phone ?? '',
  });

  try {
    const customer = await customerBackend('customer/profile', {
      method: 'PATCH',
      body: payload,
      headerName: 'X-Customer-Identity',
      claims: { purpose: 'customer', user_id: session.userId },
    });
    return NextResponse.json({ customer }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const status = error.status && error.status < 500 ? error.status : 503;
    return NextResponse.json(
      {
        message: status === 503 ? 'Layanan restoran tidak tersedia.' : error.message,
        ...(status === 422 && error.errors ? { errors: error.errors } : {}),
      },
      { status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
