

<?php

use App\Http\Controllers\Api\Student\CareerAnalysisController;
use App\Http\Controllers\Api\Student\CareerGoalController;
use Illuminate\Support\Facades\Route;

Route::get('/career-paths', [
    CareerGoalController::class, 'index',
]);

Route::get('/career-paths/{careerPath}', [
    CareerGoalController::class, 'show',
]);

Route::middleware([
    'auth:sanctum',
    'active',
    'verified',
    'role:student',
])
    ->prefix('student')
    ->group(function () {

        Route::get('/career-goal', [
            CareerGoalController::class, 'current',
        ]);

        Route::put('/career-goal', [
            CareerGoalController::class, 'update',
        ]);
    });

Route::middleware([
    'auth:sanctum',
    'active',
    'verified',
    'role:student',
])
    ->prefix('student/career-analysis')
    ->group(function () {

        Route::post(
            '/career-path',
            [CareerAnalysisController::class, 'analyzeCareerPath']
        )->middleware('throttle:3,1,career-path-analysis');

        Route::post(
            '/job-description',
            [CareerAnalysisController::class, 'analyzeJobDescription']
        )->middleware('throttle:3,1,job-description-analysis');

        Route::get(
            '/',
            [CareerAnalysisController::class, 'index']
        );

        Route::get(
            '/{id}',
            [CareerAnalysisController::class, 'show']
        )->whereNumber('id');
    });
