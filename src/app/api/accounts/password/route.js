import { proxyToBackend } from '@/lib/backend-proxy';
export const dynamic = 'force-dynamic';
export const PATCH = request => proxyToBackend(request, 'accounts/password');
