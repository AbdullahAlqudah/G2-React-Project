<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    // Restrict access to the specified user roles.
    public function handle(
        Request $request,
        Closure $next,
        string ...$roles
    ): Response {
        $user = $request->user();

        // Ensure the user is authenticated.
        if (!$user) {
            return response()->json([
                'message' => 'Unauthenticated.',
            ], 401);
        }

        // Check whether the user's role is allowed.
        if (!in_array($user->role->value, $roles, true)) {
            return response()->json([
                'message' => 'You do not have permission.',
            ], 403);
        }

        // Allow authorized users to continue.
        return $next($request);
    }
}