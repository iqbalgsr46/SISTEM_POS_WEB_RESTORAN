import GoogleProvider from 'next-auth/providers/google';
import CredentialsProvider from 'next-auth/providers/credentials';
import { createProxySessionCallback, createStaffCallbacks } from './staff-auth-core.mjs';
import { staffBackend } from './staff-backend';

function extractClientIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'] || req?.headers?.get?.('x-forwarded-for');
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  const realIp = req?.headers?.['x-real-ip'] || req?.headers?.get?.('x-real-ip');
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return 'unknown';
}

// Konfigurasi login Google dan Username/Password staf via NextAuth; status serta peran diperiksa live di backend.
export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      httpOptions: {
        timeout: 10000,
      },
      authorization: {
        params: {
          prompt: 'select_account',
          access_type: 'offline',
          response_type: 'code',
        },
      },
    }),
    CredentialsProvider({
      id: 'credentials',
      name: 'Username & Password',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        const username = String(credentials?.username || '').trim().toLowerCase();
        const password = String(credentials?.password || '');
        if (!username || !password) {
          throw new Error('Username dan password wajib diisi.');
        }

        const data = await staffBackend('auth/credentials', {
          method: 'POST',
          body: JSON.stringify({
            username,
            password,
            client_ip: extractClientIp(req),
          }),
          claims: { purpose: 'credentials_login' },
        });

        if (!data?.sub || !data?.account) {
          return null;
        }

        return {
          id: String(data.account.id),
          staffSub: String(data.sub),
          name: data.account.name || data.account.username,
          email: data.account.email || data.account.username,
        };
      },
    }),
  ],
  pages: { signIn: '/staff/login', error: '/staff/login' },
  callbacks: createStaffCallbacks(staffBackend),
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
  secret: process.env.NEXTAUTH_SECRET,
};

// Lightweight session decode for backend proxy routes: Laravel StaffIdentity validates
// live DB status & role on every protected endpoint, avoiding double auth/me round-trips.
export const proxyAuthOptions = {
  ...authOptions,
  callbacks: {
    session: createProxySessionCallback(),
  },
};
