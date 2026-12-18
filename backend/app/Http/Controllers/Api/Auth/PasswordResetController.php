<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PasswordResetController extends Controller
{
    // Send a password reset link to an active account.
    public function forgot(
        ForgotPasswordRequest $request
    ): JsonResponse {
        Password::sendResetLink([
            'email' => $request->validated('email'),
            'status' => UserStatus::Active->value,
        ]);

        // Return a generic response to prevent account enumeration.
        return response()->json([
            'message' => 'If the account exists, a password reset link will be sent.',
        ]);
    }

    // Reset the user's password using a valid token.
    public function reset(
        ResetPasswordRequest $request
    ): JsonResponse {
        $credentials = $request->validated();

        $credentials['status'] = UserStatus::Active->value;

        $status = Password::reset(
            $credentials,
            function (User $user, string $password): void {

                DB::transaction(function () use ($user, $password) {

                    // Update the password and remember token.
                    $user->forceFill([
                        'password' => Hash::make($password),
                        'remember_token' => Str::random(60),
                    ])->save();

                    // Revoke existing database sessions.
                    DB::table('sessions')
                        ->where('user_id', $user->id)
                        ->delete();

                    // Revoke existing personal access tokens.
                    $user->tokens()->delete();
                });

                event(new PasswordReset($user));
            }
        );

        // Reject invalid or expired reset tokens.
        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => ['Invalid or expired password reset request.'],
            ]);
        }

        return response()->json([
            'message' => 'Password reset successfully.',
        ]);
    }
}