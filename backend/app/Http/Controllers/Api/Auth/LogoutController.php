<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

class LogoutController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        // Log out the authenticated user.
        Auth::guard('web')->logout();

        // Invalidate the current session.
        $request->session()->invalidate();

        // Regenerate the CSRF token.
        $request->session()->regenerateToken();

        // Return a successful logout response.
        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }
}