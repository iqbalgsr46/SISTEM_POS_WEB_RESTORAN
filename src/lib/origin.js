export function getAllowedOrigins(requestUrl) {
  const allowed = new Set();
  const candidates = [
    process.env.NEXTAUTH_URL || (requestUrl ? new URL(requestUrl).origin : ''),
    ...String(process.env.TRUSTED_ORIGINS || '').split(','),
  ];

  for (const raw of candidates) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    try {
      allowed.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed origin entries so validation fails closed.
    }
  }
  return allowed;
}

export function isAllowedOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  return getAllowedOrigins(request.url).has(origin);
}
