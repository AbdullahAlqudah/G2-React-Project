<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureContentEmailIsVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        // DEV 1: User has verification methods but does not yet implement MustVerifyEmail.
        // Use Laravel's verified middleware here once the shared auth model implements that contract.
        abort_unless($request->user()?->hasVerifiedEmail(), 403, 'Verify your email before continuing.');

        return $next($request);
    }
}
