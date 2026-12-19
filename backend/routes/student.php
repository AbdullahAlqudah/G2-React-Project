<?php

use App\Http\Controllers\Api\Student\StudentOverviewController;
use App\Http\Controllers\Api\Student\CoursePlayerController;
use App\Http\Controllers\Api\Student\PlacementController;
use App\Http\Controllers\Api\Student\CourseQuizController;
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
    Route::get('placement', [PlacementController::class, 'overview'])->name('placement.overview');
    Route::get('placement/attempts', [PlacementController::class, 'history'])->name('placement.history');
    Route::post('placement/quizzes/{quiz}/start', [PlacementController::class, 'start'])
        ->whereNumber('quiz')->middleware('throttle:15,1,placement-start')->name('placement.start');
    Route::get('placement/attempts/{attempt}', [PlacementController::class, 'show'])
        ->whereNumber('attempt')->name('placement.show');
    Route::patch('placement/attempts/{attempt}/answer', [PlacementController::class, 'save'])
        ->whereNumber('attempt')->middleware('throttle:120,1,placement-answer')->name('placement.answer');
    Route::post('placement/attempts/{attempt}/submit', [PlacementController::class, 'submit'])
        ->whereNumber('attempt')->middleware('throttle:20,1,placement-submit')->name('placement.submit');
    Route::get('quizzes', [CourseQuizController::class, 'index'])->name('quizzes.index');
    Route::get('quizzes/attempts', [CourseQuizController::class, 'history'])->name('quizzes.history');
    Route::post('quizzes/{quiz}/start', [CourseQuizController::class, 'start'])
        ->whereNumber('quiz')->middleware('throttle:15,1,course-quiz-start')->name('quizzes.start');
    Route::get('quizzes/attempts/{attempt}', [CourseQuizController::class, 'show'])
        ->whereNumber('attempt')->name('quizzes.show');
    Route::patch('quizzes/attempts/{attempt}/answer', [CourseQuizController::class, 'save'])
        ->whereNumber('attempt')->middleware('throttle:120,1,course-quiz-answer')->name('quizzes.answer');
    Route::post('quizzes/attempts/{attempt}/submit', [CourseQuizController::class, 'submit'])
        ->whereNumber('attempt')->middleware('throttle:20,1,course-quiz-submit')->name('quizzes.submit');
});
