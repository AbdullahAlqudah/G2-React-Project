<?php

use App\Http\Controllers\Api\Student\MockInterviewController;
use Illuminate\Support\Facades\Route;

Route::middleware([
    'auth:sanctum',
    'active',
    'verified',
    'role:student',
])
    ->prefix('student/mock-interviews')
    ->group(function () {

        Route::get('/', [MockInterviewController::class, 'index']);

        Route::post('/', [MockInterviewController::class, 'store'])
            ->middleware('throttle:3,1,mock-start');

        Route::get('/{id}', [MockInterviewController::class, 'show'])
            ->whereNumber('id');

        Route::post('/{id}/answer', [MockInterviewController::class, 'answer'])
            ->whereNumber('id')
            ->middleware('throttle:30,1,mock-answer');

        Route::post('/{id}/finish', [MockInterviewController::class, 'finish'])
            ->whereNumber('id')
            ->middleware('throttle:3,1,mock-finish');
    });
