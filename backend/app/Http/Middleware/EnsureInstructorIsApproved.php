<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Enums\InstructorStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureInstructorIsApproved
{
    // Allow only approved instructors to access instructor features.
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

        // Ensure the user is an approved instructor.
        if ( $user->role !== UserRole::Instructor || $user->instructor_status !== InstructorStatus::Approved) {
            return response()->json([
                'message' => 'Instructor approval is required.',
            ], 403);
        }

        // Continue to the requested instructor feature.
        return $next($request);
    }
}