<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EmailVerificationController extends Controller
{
    // Verify the user's email address using a signed URL.
    public function verify(
        Request $request,
        string $id,
        string $hash
    ): JsonResponse {
        $user = User::findOrFail($id);

        // Prevent blocked accounts from being verified.
        abort_unless(
            $user->status === UserStatus::Active,
            403
        );

        // Ensure the verification link matches the user's email.
        abort_unless(
            hash_equals(
                sha1($user->getEmailForVerification()),
                $hash
            ),
            403
        );

        // Avoid verifying an already verified account.
        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email is already verified.',
            ]);
        }

        // Mark the email address as verified.
        if ($user->markEmailAsVerified()) {
            event(new Verified($user));
        }

        return response()->json([
            'message' => 'Email verified successfully.',
        ]);
    }

    // Resend the email verification notification.
    public function resend(Request $request): JsonResponse
    {
        $user = $request->user();

        // Check whether verification is still required.
        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email is already verified.',
            ]);
        }

        // Send a new verification link.
        $user->sendEmailVerificationNotification();

        return response()->json([
            'message' => 'Verification email sent successfully.',
        ]);
    }
}