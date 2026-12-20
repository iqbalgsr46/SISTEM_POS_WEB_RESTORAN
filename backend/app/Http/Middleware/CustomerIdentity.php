<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;

class CustomerIdentity
{
    public function handle(Request $request, Closure $next)
    {
        $secret = config('staff.secret');
        abort_unless(is_string($secret) && strlen($secret) >= 32, 503, 'Identity configuration missing.');
        abort_unless($request->header('X-Customer-Identity') !== null && $request->header('X-Customer-Identity') !== '', 401);

        $claims = SignedIdentity::verifyHeader($request, 'X-Customer-Identity');
        abort_unless(is_array($claims), 401);
        abort_unless(($claims['purpose'] ?? '') === 'customer', 403);

        $userId = $claims['user_id'] ?? null;
        abort_unless(is_int($userId) && $userId > 0, 403);

        $customer = User::query()->where('id', $userId)->where('role', 'CUSTOMER')->first();
        abort_unless($customer !== null, 403);

        $request->attributes->set('customer', $customer);
        return $next($request);
    }
}
