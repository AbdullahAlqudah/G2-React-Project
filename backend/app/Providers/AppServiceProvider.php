<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Generate password reset links for the React application.
        ResetPassword::createUrlUsing(
            function (object $user, string $token): string {

                $frontendUrl = rtrim(
                    config('app.frontend_url'),
                    '/'
                );

                return $frontendUrl . '/reset-password?' .
                    http_build_query([
                        'token' => $token,
                        'email' => $user->email,
                    ]);
            }
        );
    }
}