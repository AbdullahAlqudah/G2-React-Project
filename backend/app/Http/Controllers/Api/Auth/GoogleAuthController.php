<?php

namespace App\Http\Controllers\Api\Auth;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

class GoogleAuthController extends Controller
{
    public function redirect(): RedirectResponse
    {
        if (Auth::guard('web')->check()) {
            return $this->frontendRedirect('already_authenticated');
        }

        return Socialite::driver('google')->redirect();
    }

    public function callback(Request $request): RedirectResponse
    {
        if (Auth::guard('web')->check()) {
            return $this->frontendRedirect('already_authenticated');
        }

        try {
            $googleUser = Socialite::driver('google')->user();

            $googleId = $googleUser->getId();
            $email = $googleUser->getEmail();

            if (
                !$googleId ||
                !$email ||
                !filter_var($email, FILTER_VALIDATE_EMAIL) ||
                ($googleUser->user['email_verified'] ?? false) !== true
            ) {
                return $this->frontendRedirect('unverified_email');
            }

            $user = DB::transaction(function () use (
                $googleUser,
                $googleId,
                $email
            ) {
                $user = User::withTrashed()
                    ->where('google_id', $googleId)
                    ->first();

                if ($user) {
                    return $user;
                }

                if (
                    User::withTrashed()
                    ->where('email', $email)
                    ->exists()
                ) {
                    return null;
                }

                $user = new User([
                    'name' => Str::limit(
                        $googleUser->getName() ?: 'Google User',
                        255,
                        ''
                    ),
                    'email' => $email,
                    'password' => Str::random(64),
                    'role' => UserRole::Student,
                    'status' => UserStatus::Active,
                ]);

                $user->google_id = $googleId;
                $user->email_verified_at = now();
                $user->save();

                return $user;
            });

            if (!$user) {
                return $this->frontendRedirect('account_exists');
            }

            if (
                $user->trashed() ||
                $user->status !== UserStatus::Active ||
                $user->role !== UserRole::Student ||
                !$user->email_verified_at
            ) {
                return $this->frontendRedirect('account_unavailable');
            }

            Auth::guard('web')->login($user);

            $request->session()->regenerate();

            return $this->frontendRedirect();
        } catch (Throwable $exception) {
            return $this->frontendRedirect('google_failed');
        }
    }

    private function frontendRedirect(
        ?string $error = null
    ): RedirectResponse {
        $url = rtrim(config('services.google.frontend_url'), '/')
            . '/login/student';

        if ($error) {
            $url .= '?google_error=' . urlencode($error);
        }

        return redirect()->away($url);
    }
}
