<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireLocalDevelopment
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! app()->environment('local', 'testing')) {
            $secret = config('staff.secret');
            abort_unless(
                is_string($secret) && strlen($secret) >= 32,
                503,
                'Akses operasional menunggu integrasi autentikasi staf.'
            );
        }

        return $next($request);
    }
}
