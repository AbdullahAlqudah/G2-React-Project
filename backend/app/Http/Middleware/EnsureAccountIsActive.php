<?php

namespace App\Http\Middleware;

use App\Enums\UserStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountIsActive
{
    // Prevent blocked users from accessing protected routes.
    public function handle(
        Request $request,
        Closure $next
    ): Response {
        $user = $request->user();

        // Ensure the user is authenticated.
        if (!$user) {
            return response()->json([
                'message' => 'Unauthenticated.',
            ], 401);
        }

        // Ensure the account is active.
        if ($user->status !== UserStatus::Active) {
            return response()->json([
                'message' => 'Your account is blocked.',
            ], 403);
        }

        // Continue processing the request.
        return $next($request);
    }
}