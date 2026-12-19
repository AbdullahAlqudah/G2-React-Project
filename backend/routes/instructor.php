<?php

use App\Http\Controllers\Api\Instructor\CurriculumController;
use App\Http\Controllers\Api\Instructor\InstructorContentController;
use App\Http\Controllers\Api\Instructor\InstructorCourseController;
use App\Http\Controllers\Api\Instructor\QuizController;
use App\Http\Controllers\Api\Instructor\QuizGenerationController;
use App\Http\Controllers\Api\Instructor\ReportingController;
use App\Http\Middleware\EnsureContentEmailIsVerified;
use Illuminate\Support\Facades\Route;

// DEV 1 registers the account and approval middleware used by every authoring route.
Route::prefix('instructor')->name('instructor.')->middleware([
    'auth:sanctum', 'active', EnsureContentEmailIsVerified::class, 'role:instructor', 'instructor.approved',
])->group(function (): void {
    Route::get('dashboard', [ReportingController::class, 'dashboard']);
    Route::get('students', [ReportingController::class, 'students']);
    Route::get('students/{enrollment}', [ReportingController::class, 'student']);
    Route::get('earnings', [ReportingController::class, 'earnings']);
    Route::get('reviews', [ReportingController::class, 'reviews']);

    Route::get('options/categories', [InstructorCourseController::class, 'categories']);
    Route::get('options/skills', [InstructorCourseController::class, 'skillOptions']);
    Route::get('options/career-paths', [QuizController::class, 'careerPaths']);
    Route::get('options/courses', [InstructorCourseController::class, 'options']);

    Route::apiResource('courses', InstructorCourseController::class);
    Route::prefix('courses/{course}')->group(function (): void {
        Route::match(['POST', 'PUT'], 'thumbnail', [InstructorCourseController::class, 'thumbnail']);
        Route::post('categories', [InstructorCourseController::class, 'category']);
        Route::match(['POST', 'DELETE'], 'skills', [InstructorCourseController::class, 'skills']);
        Route::post('{action}', [InstructorCourseController::class, 'status'])->whereIn('action', ['draft', 'publish', 'unpublish']);
        Route::post('request-approval', [
            InstructorCourseController::class,
            'requestApproval',
        ]);
        Route::get('sections', [CurriculumController::class, 'index']);
        Route::post('sections', [CurriculumController::class, 'storeSection']);
        Route::put('sections/reorder', [CurriculumController::class, 'reorder']);
        Route::put('sections/{section}', [CurriculumController::class, 'updateSection'])->whereNumber('section');
        Route::delete('sections/{section}', [CurriculumController::class, 'destroySection'])->whereNumber('section');
        Route::prefix('sections/{section}')->whereNumber('section')->group(function (): void {
            Route::get('lessons', [CurriculumController::class, 'lessons']);
            Route::post('lessons', [CurriculumController::class, 'storeLesson']);
            Route::put('lessons/reorder', [CurriculumController::class, 'reorder']);
            Route::get('lessons/{lesson}', [CurriculumController::class, 'showLesson'])->whereNumber('lesson');
            Route::put('lessons/{lesson}', [CurriculumController::class, 'updateLesson'])->whereNumber('lesson');
            Route::delete('lessons/{lesson}', [CurriculumController::class, 'destroyLesson'])->whereNumber('lesson');
            Route::match(['POST', 'DELETE'], 'lessons/{lesson}/materials/{kind}/{asset?}', [CurriculumController::class, 'material'])
                ->whereIn('kind', ['video', 'pdf', 'resource']);
        });
        Route::post('generate-quiz', [QuizGenerationController::class, 'generate'])->middleware('throttle:5,1,instructor-quiz');
    });

    Route::post('quizzes/generated', [QuizGenerationController::class, 'store']);
    Route::apiResource('quizzes', QuizController::class);
    Route::post('quizzes/{quiz}/{action}', [QuizController::class, 'status'])->whereIn('action', ['publish', 'unpublish']);
    Route::get('question-bank', [QuizController::class, 'bank']);
    Route::post('question-bank', [QuizController::class, 'storeBank']);
    Route::put('question-bank/{question}', [QuizController::class, 'updateBank']);
    Route::delete('question-bank/{question}', [QuizController::class, 'deleteBank']);
    Route::post('quizzes/{quiz}/questions/import', [QuizController::class, 'copyQuestion']);
    Route::post('quizzes/{quiz}/questions', [QuizController::class, 'storeQuestion']);
    Route::put('quizzes/{quiz}/questions/{question}', [QuizController::class, 'updateQuestion']);
    Route::delete('quizzes/{quiz}/questions/{question}', [QuizController::class, 'deleteQuestion']);
});

Route::get('instructor-content/courses', [InstructorContentController::class, 'catalog']);
Route::get('courses/{course}/preview', [InstructorContentController::class, 'preview'])->whereNumber('course');
Route::get('courses/{course}/preview/lessons/{lesson}', [InstructorContentController::class, 'previewLesson'])
    ->whereNumber(['course', 'lesson']);
Route::get('instructor-content/courses/{course}/thumbnail', [InstructorContentController::class, 'thumbnail'])->name('instructor-content.thumbnail');
Route::get('instructor-content/lessons/{lesson}/assets/{asset}', [InstructorContentController::class, 'asset'])->name('instructor-content.asset');

Route::prefix('learning')->middleware(['auth:sanctum', 'active', EnsureContentEmailIsVerified::class, 'role:student'])->group(function (): void {
    Route::get('courses/{course}/curriculum', [InstructorContentController::class, 'learning']);
    Route::get('courses/{course}/lessons/{lesson}', [InstructorContentController::class, 'lesson']);
    Route::get('quizzes/{quiz}/questions', [InstructorContentController::class, 'quiz']);
    Route::get('career-paths/{careerPath}/placement-quizzes', [InstructorContentController::class, 'placement']);
});
