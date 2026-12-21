<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\Auth\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LoginController extends Controller
{
    public function store(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();

        $credentials = [
            'email' => $data['email'],
            'password' => $data['password'],
            'status' => UserStatus::Active->value,
        ];

        if (! Auth::guard('web')->attemptWhen(
            $credentials,
            function (User $user): bool {
                if (! $user->hasVerifiedEmail() && DB::table('email_otps')->where('user_id', $user->id)->exists()) {
                    throw ValidationException::withMessages([
                        'email' => ['Please verify your email address before signing in.'],
                    ]);
                }

                return true;
            },
            $request->boolean('remember')
        )) {
            throw ValidationException::withMessages([
                'email' => ['Invalid credentials or unavailable account.'],
            ]);
        }

        $request->session()->regenerate();

        return (new UserResource(Auth::guard('web')->user()))->response();
    }
}
