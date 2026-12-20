import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from './auth-options';
import { staffBackend } from './staff-backend';
import { getCustomerSessionFromCookies } from './customer-session';
export async function proxyToBackend(request, resource) {
 const url = new URL(request.url);
 const mutation = !['GET','HEAD'].includes(request.method);
 if (mutation && request.headers.get('origin') !== new URL(process.env.NEXTAUTH_URL || url.origin).origin)
  return NextResponse.json({message:'Origin rejected'}, {status:403});
 try {
   const session = await getServerSession(authOptions);
   let claims = session?.user?.googleSub
     ? {
         purpose: 'staff',
         sub: session.user.googleSub,
         name: session.user.account?.name || session.user.account?.email || 'Administrator POS'
       }
     : undefined;
   const customerSession = resource === 'orders' && request.method === 'POST' ? getCustomerSessionFromCookies() : null;
   const customerClaims = customerSession
     ? { purpose: 'customer', user_id: customerSession.userId }
     : undefined;
  const data = await staffBackend(resource+url.search,{method:request.method,body:mutation ? await request.text() : '',claims,customerClaims});
  return NextResponse.json(data,{status:request.method==='POST'?201:200,headers:{'Cache-Control':'no-store'}});
 } catch(error) {
  const status = error.status && error.status < 500 ? error.status : 503;
  return NextResponse.json({message:status===503?'Layanan restoran tidak tersedia.':error.message,...(status===422 && error.errors ? {errors:error.errors} : {})},{status,headers:{'Cache-Control':'no-store'}});
 }
}
