<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class EmailOtpController extends Controller
{
    public function issue(User $user): void
    {
        $code = (string) random_int(100000, 999999);

        DB::table('email_otps')->updateOrInsert(
            ['user_id' => $user->id],
            [
                'code_hash' => Hash::make($code),
                'expires_at' => now()->addMinutes(10),
                'attempts' => 0,
                'last_sent_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        Mail::raw(
            "Your CareerPath AI verification code is: {$code}\n\nThis code expires in 10 minutes.",
            function ($message) use ($user) {
                $message->to($user->email)
                    ->subject('CareerPath AI - Email Verification Code');
            }
        );
    }

    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'code' => ['required', 'digits:6'],
        ]);

        $user = User::where('email', strtolower(trim($data['email'])))->first();

        if (!$user || $user->email_verified_at) {
            return response()->json(['message' => 'Invalid or expired code.'], 422);
        }

        $otp = DB::table('email_otps')->where('user_id', $user->id)->first();

        if (!$otp || now()->greaterThan($otp->expires_at) || $otp->attempts >= 5) {
            return response()->json(['message' => 'Invalid or expired code. Request a new code.'], 422);
        }

        if (!Hash::check($data['code'], $otp->code_hash)) {
            DB::table('email_otps')->where('user_id', $user->id)->increment('attempts');
            return response()->json(['message' => 'Invalid or expired code.'], 422);
        }

        $user->forceFill(['email_verified_at' => now()])->save();
        DB::table('email_otps')->where('user_id', $user->id)->delete();

        return response()->json(['message' => 'Email verified successfully.']);
    }

    public function resend(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email']]);

        $user = User::where('email', strtolower(trim($data['email'])))->first();

        if (!$user || $user->email_verified_at) {
            return response()->json([
                'message' => 'If verification is required, a new code will be sent.',
            ]);
        }

        $previous = DB::table('email_otps')->where('user_id', $user->id)->first();

        if ($previous && now()->diffInSeconds($previous->last_sent_at) < 60) {
            return response()->json(['message' => 'Please wait before requesting another code.'], 429);
        }

        $this->issue($user);

        return response()->json(['message' => 'A new verification code has been sent.']);
    }
}
