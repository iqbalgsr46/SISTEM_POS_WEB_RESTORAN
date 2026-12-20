<?php
namespace App\Http\Middleware;
use Closure;
use Illuminate\Http\Request;
class SignedIdentity {
 public static function verifyHeader(Request $request, string $headerName = 'X-Staff-Identity'): ?array {
  $secret = config('staff.secret');
  if (!is_string($secret) || strlen($secret) < 32) return null;
  $raw = $request->header($headerName, '');
  if ($raw === '') return null;
  $parts = explode('.', $raw);
  if (count($parts) !== 2 || !hash_equals(hash_hmac('sha256', $parts[0], $secret), $parts[1])) return null;
  $claims = json_decode(base64_decode(strtr($parts[0], '-_', '+/'), true) ?: '', true);
  if (!is_array($claims) || !is_int($claims['exp'] ?? null) || $claims['exp'] < time() || $claims['exp'] > time()+60) return null;
  if (($claims['method'] ?? '') !== $request->method() || ($claims['uri'] ?? '') !== $request->getRequestUri()) return null;
  if (!hash_equals(hash('sha256', $request->getContent()), $claims['body'] ?? '')) return null;
  return $claims;
 }
 public function handle(Request $request, Closure $next) {
  $secret = config('staff.secret');
  abort_unless(is_string($secret) && strlen($secret) >= 32, 503, 'Staff identity configuration missing.');
  $claims = self::verifyHeader($request, 'X-Staff-Identity');
  abort_unless(is_array($claims), 401);
  $request->attributes->set('identity', $claims);
  return $next($request);
 }
}
