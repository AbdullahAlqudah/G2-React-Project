<?php

use App\Http\Controllers\Api\Student\StudentOverviewController;
use App\Http\Controllers\Api\Student\CoursePlayerController;
use App\Http\Middleware\EnsureContentEmailIsVerified;
use Illuminate\Support\Facades\Route;

Route::prefix('student')->name('student.')->middleware([
    'auth:sanctum', 'active', EnsureContentEmailIsVerified::class, 'role:student',
])->group(function (): void {
    Route::get('dashboard', [StudentOverviewController::class, 'dashboard'])->name('dashboard');
    Route::get('courses', [StudentOverviewController::class, 'courses'])->name('courses');
    Route::get('courses/{course}/progress', [CoursePlayerController::class, 'progress'])
        ->whereNumber('course')->name('courses.progress');
    Route::patch('courses/{course}/lessons/{lesson}/progress', [CoursePlayerController::class, 'update'])
        ->whereNumber(['course', 'lesson'])->name('lessons.progress');
});
