<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Auth\GoogleAuthController;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/auth/google/redirect', [
    GoogleAuthController::class,
    'redirect',
])->middleware('throttle:10,1')
    ->name('google.redirect');

Route::get('/auth/google/callback', [
    GoogleAuthController::class,
    'callback',
])->middleware('throttle:10,1')
    ->name('google.callback');