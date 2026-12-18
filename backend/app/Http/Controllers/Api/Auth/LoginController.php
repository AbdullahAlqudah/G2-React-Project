<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\Auth\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class LoginController extends Controller
{
    // Authenticate the user using session-based authentication.
    public function store(LoginRequest $request): JsonResponse
    {
        // Retrieve validated login data.
        $data = $request->validated();

        // Prepare the authentication credentials.
        $credentials = [
            'email' => $data['email'],
            'password' => $data['password'],
            'status' => UserStatus::Active->value,
        ];

        // Attempt to authenticate an active user.
        if (!Auth::guard('web')->attempt(
            $credentials,
            $request->boolean('remember')
        )) {
            throw ValidationException::withMessages([
                'email' => ['Invalid credentials or unavailable account.'],
            ]);
        }

        // Regenerate the session to prevent session fixation attacks.
        $request->session()->regenerate();

        // Retrieve the authenticated user.
        $user = Auth::guard('web')->user();

        // Return the authenticated user's information.
        return (new UserResource($user))->response();
    }
}