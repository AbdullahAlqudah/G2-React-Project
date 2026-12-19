<?php

use App\Http\Controllers\Api\Student\StudentOverviewController;
use App\Http\Controllers\Api\Student\CoursePlayerController;
use App\Http\Controllers\Api\Student\PlacementController;
use App\Http\Controllers\Api\Student\CourseQuizController;
use App\Http\Controllers\Api\Student\StudentProgressController;
use App\Http\Controllers\Api\Student\StudentAiController;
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
    Route::get('courses/{course}/completion', [StudentProgressController::class, 'completion'])->whereNumber('course')->name('courses.completion');
    Route::post('courses/{course}/complete', [StudentProgressController::class, 'complete'])->whereNumber('course')->middleware('throttle:20,1,course-complete')->name('courses.complete');
    Route::post('courses/{course}/certificate', [StudentProgressController::class, 'issue'])->whereNumber('course')->middleware('throttle:20,1,certificate-issue')->name('certificates.issue');
    Route::get('certificates', [StudentProgressController::class, 'certificates'])->name('certificates.index');
    Route::get('certificates/{code}', [StudentProgressController::class, 'certificate'])->where('code', '[A-Za-z0-9-]{1,100}')->name('certificates.show');
    Route::get('progress', [StudentProgressController::class, 'progress'])->name('career-progress');
    Route::get('roadmaps', [StudentProgressController::class, 'roadmaps'])->name('roadmaps.index');
    Route::patch('roadmaps/{roadmap}/steps/{index}', [StudentProgressController::class, 'updateStep'])
        ->whereNumber(['roadmap', 'index'])->middleware('throttle:60,1,roadmap-step')->name('roadmaps.step');
    Route::get('courses/{course}/lessons/{lesson}/study-chat', [StudentAiController::class, 'history'])
        ->whereNumber(['course', 'lesson'])->name('study.history');
    Route::post('courses/{course}/lessons/{lesson}/study-chat', [StudentAiController::class, 'send'])
        ->whereNumber(['course', 'lesson'])->middleware('throttle:10,1,student-study-ai')->name('study.send');
    Route::delete('courses/{course}/lessons/{lesson}/study-chat', [StudentAiController::class, 'clear'])
        ->whereNumber(['course', 'lesson'])->middleware('throttle:10,1,student-study-clear')->name('study.clear');
    Route::post('quizzes/attempts/{attempt}/grade', [StudentAiController::class, 'gradeCourse'])
        ->whereNumber('attempt')->middleware('throttle:15,1,student-ai-grade')->name('quizzes.grade');
    Route::post('placement/attempts/{attempt}/grade', [StudentAiController::class, 'gradePlacement'])
        ->whereNumber('attempt')->middleware('throttle:15,1,student-ai-grade')->name('placement.grade');
});
