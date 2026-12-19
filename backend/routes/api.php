<?php

use App\Http\Controllers\Api\Admin\AiInsightsController;
use App\Http\Controllers\Api\Admin\CareerPathController;
// Authentication controllers.
use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\CourseModerationController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\InstructorController;
use App\Http\Controllers\Api\Admin\ReviewController;
use App\Http\Controllers\Api\Admin\SkillController;
use App\Http\Controllers\Api\Admin\TransactionController;
// Admin controllers.
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Auth\EmailOtpController;
use App\Http\Controllers\Api\Auth\EmailVerificationController;
use App\Http\Controllers\Api\Auth\LoginController;
use App\Http\Controllers\Api\Auth\LogoutController;
use App\Http\Controllers\Api\Auth\PasswordResetController;
use App\Http\Controllers\Api\Auth\ProfileController;
use App\Http\Controllers\Api\Auth\RegisterController;
use App\Http\Controllers\Api\Marketplace\CartController;
use App\Http\Controllers\Api\Marketplace\CheckoutController;
use App\Http\Controllers\Api\Marketplace\CourseDetailsController;
use App\Http\Controllers\Api\Marketplace\CourseListingController;
use App\Http\Controllers\Api\Marketplace\CourseRecommendationController;
use App\Http\Controllers\Api\Marketplace\FreeEnrollmentController;
use App\Http\Controllers\Api\Marketplace\InstructorProfileController;
use App\Http\Controllers\Api\Marketplace\LandingPageController;
use App\Http\Controllers\Api\Marketplace\PurchaseHistoryController;
use App\Http\Controllers\Api\Marketplace\RoadmapController;
use App\Http\Controllers\Api\Marketplace\StripeWebhookController;
use App\Http\Controllers\Api\Marketplace\StudentReviewController;
use App\Http\Controllers\Api\Marketplace\WishlistController;
use App\Http\Resources\Auth\UserResource;
use Illuminate\Http\Request;
// API resources.
use Illuminate\Support\Facades\Route;

// Public marketplace routes.
Route::get('/marketplace/landing', [LandingPageController::class, 'index'])
    ->name('marketplace.landing');

Route::get('/marketplace/courses', [CourseListingController::class, 'index'])
    ->name('marketplace.courses.index');

Route::get('/marketplace/courses/{courseId}', [CourseDetailsController::class, 'show'])
    ->whereNumber('courseId')
    ->name('marketplace.courses.show');

Route::get('/marketplace/instructors/{instructorId}', [InstructorProfileController::class, 'show'])
    ->whereNumber('instructorId')
    ->name('marketplace.instructors.show');

// Private student marketplace routes.
Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/courses/{courseId}/enrollment')->whereNumber('courseId')->name('marketplace.enrollment.')->group(function () {
        Route::get('/', [FreeEnrollmentController::class, 'show'])->name('show');
        Route::post('/', [FreeEnrollmentController::class, 'store'])->name('store');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/wishlist')->name('marketplace.wishlist.')->group(function () {
        Route::get('/', [WishlistController::class, 'index'])->name('index');
        Route::post('/', [WishlistController::class, 'store'])->name('store');
        Route::delete('/{courseId}', [WishlistController::class, 'destroy'])->whereNumber('courseId')->name('destroy');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/cart')->name('marketplace.cart.')->group(function () {
        Route::get('/', [CartController::class, 'index'])->name('index');
        Route::post('/', [CartController::class, 'store'])->name('store');
        Route::post('/move-from-wishlist', [CartController::class, 'move'])->name('move');
        Route::delete('/', [CartController::class, 'clear'])->name('clear');
        Route::delete('/{courseId}', [CartController::class, 'destroy'])->whereNumber('courseId')->name('destroy');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/checkout')->name('marketplace.checkout.')->group(function () {
        Route::post('/', [CheckoutController::class, 'store'])->name('store');
        Route::get('/orders/{orderId}', [CheckoutController::class, 'show'])->whereNumber('orderId')->name('show');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/orders')->name('marketplace.orders.')->group(function () {
        Route::get('/', [PurchaseHistoryController::class, 'index'])->name('index');
        Route::get('/{orderId}', [PurchaseHistoryController::class, 'show'])->whereNumber('orderId')->name('show');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/reviews/{type}/{targetId}')->where(['type' => 'course|instructor', 'targetId' => '[0-9]+'])
    ->name('marketplace.reviews.')->group(function () {
        Route::get('/', [StudentReviewController::class, 'show'])->name('show');
        Route::post('/', [StudentReviewController::class, 'store'])->name('store');
        Route::put('/', [StudentReviewController::class, 'update'])->name('update');
        Route::delete('/', [StudentReviewController::class, 'destroy'])->name('destroy');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/recommendations')->name('marketplace.recommendations.')->group(function () {
        Route::get('/', [CourseRecommendationController::class, 'show'])->name('show');
        Route::put('/career-goal', [CourseRecommendationController::class, 'goal'])->name('goal');
        Route::post('/', [CourseRecommendationController::class, 'generate'])->middleware('throttle:3,1,marketplace-recommendations')->name('generate');
    });

Route::middleware(['auth:sanctum', 'active', 'verified', 'role:student'])
    ->prefix('marketplace/roadmap')->name('marketplace.roadmap.')->group(function () {
        Route::get('/', [RoadmapController::class, 'show'])->name('show');
        Route::post('/', [RoadmapController::class, 'generate'])->middleware('throttle:3,1,marketplace-roadmap')->name('generate');
    });

// Stripe authenticates this API endpoint with a verified signature, not user cookies.
Route::post('/marketplace/stripe/webhook', StripeWebhookController::class)
    ->name('marketplace.stripe.webhook');

// Public authentication routes.
Route::prefix('auth')->group(function () {

    Route::post('/register', [RegisterController::class, 'store'])
        ->middleware('throttle:5,1,register');

    Route::post('/email/otp/verify', [EmailOtpController::class, 'verify'])
        ->middleware('throttle:10,1');

    Route::post('/email/otp/resend', [EmailOtpController::class, 'resend'])
        ->middleware('throttle:3,1');
    Route::post('/login', [LoginController::class, 'store'])
        ->middleware('throttle:5,1,login');

    Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])
        ->middleware('throttle:5,1,forgot');

    Route::post('/reset-password', [PasswordResetController::class, 'reset'])
        ->middleware('throttle:5,1,reset');

    Route::get('/email/verify/{id}/{hash}', [
        EmailVerificationController::class,
        'verify',
    ])
        ->middleware(['signed', 'throttle:6,1'])
        ->name('verification.verify');
});

// Authenticated routes.
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/auth/logout', [
        LogoutController::class,
        'store',
    ]);

    Route::middleware('active')->group(function () {

        Route::get('/user', function (Request $request) {
            return new UserResource($request->user());
        });

        Route::post('/auth/email/resend', [
            EmailVerificationController::class,
            'resend',
        ])->middleware('throttle:6,1');

        Route::middleware('verified')->group(function () {

            // Profile Management.
            Route::prefix('profile')->group(function () {

                Route::get('/', [
                    ProfileController::class,
                    'show',
                ]);

                Route::patch('/', [
                    ProfileController::class,
                    'update',
                ]);

                Route::put('/password', [
                    ProfileController::class,
                    'updatePassword',
                ])->middleware('throttle:5,1,password-change');

                Route::post('/avatar', [
                    ProfileController::class,
                    'uploadAvatar',
                ])->middleware('throttle:10,1,avatar');

                Route::delete('/avatar', [
                    ProfileController::class,
                    'deleteAvatar',
                ]);

                Route::post('/cv', [
                    ProfileController::class,
                    'uploadCv',
                ])->middleware('throttle:10,1,cv');

                Route::get('/cv', [
                    ProfileController::class,
                    'downloadCv',
                ]);

                Route::delete('/cv', [
                    ProfileController::class,
                    'deleteCv',
                ]);
            });

            // Admin Routes.
            Route::prefix('admin')
                ->middleware('role:admin')
                ->group(function () {

                    Route::get('/access-check', function () {
                        return response()->json([
                            'message' => 'Admin access granted.',
                        ]);
                    });

                    // Admin Dashboard.
                    Route::get('/dashboard', [
                        DashboardController::class,
                        'index',
                    ]);

                    // User Management.
                    Route::apiResource(
                        'users',
                        UserController::class
                    );

                    Route::patch('/users/{user}/block', [
                        UserController::class,
                        'block',
                    ]);

                    Route::patch('/users/{user}/unblock', [
                        UserController::class,
                        'unblock',
                    ]);

                    // Instructor Management.
                    Route::prefix('instructors')->group(function () {

                        Route::get('/', [
                            InstructorController::class,
                            'index',
                        ]);

                        Route::get('/{user}', [
                            InstructorController::class,
                            'show',
                        ]);

                        Route::patch('/{user}/approve', [
                            InstructorController::class,
                            'approve',
                        ]);

                        Route::patch('/{user}/reject', [
                            InstructorController::class,
                            'reject',
                        ]);

                        Route::patch('/{user}/suspend', [
                            InstructorController::class,
                            'suspend',
                        ]);

                        Route::patch('/{user}/reactivate', [
                            InstructorController::class,
                            'reactivate',
                        ]);
                    });

                    // Category Management.
                    Route::apiResource(
                        'categories',
                        CategoryController::class
                    );

                    // Skills Management.
                    Route::apiResource(
                        'skills',
                        SkillController::class
                    );

                    // Career Path Management.
                    Route::apiResource(
                        'career-paths',
                        CareerPathController::class
                    )->parameters([
                        'career-paths' => 'careerPath',
                    ]);

                    Route::post(
                        '/career-paths/{careerPath}/skills',
                        [
                            CareerPathController::class,
                            'assignSkill',
                        ]
                    );

                    Route::delete(
                        '/career-paths/{careerPath}/skills/{skill}',
                        [
                            CareerPathController::class,
                            'removeSkill',
                        ]
                    );

                    // Course Moderation.
                    Route::prefix('courses')->group(function () {

                        Route::get('/', [
                            CourseModerationController::class,
                            'index',
                        ]);

                        Route::get('/{course}', [
                            CourseModerationController::class,
                            'show',
                        ]);

                        Route::patch('/{course}/suspend', [
                            CourseModerationController::class,
                            'suspend',
                        ]);

                        Route::patch('/{course}/approve', [
                            CourseModerationController::class,
                            'approve',
                        ]);

                        Route::patch('/{course}/reject', [
                            CourseModerationController::class,
                            'reject',
                        ]);
                    });

                    // Transaction Management.
                    Route::get('/transactions', [
                        TransactionController::class,
                        'index',
                    ]);

                    Route::get('/transactions/{order}', [
                        TransactionController::class,
                        'show',
                    ])->whereNumber('order');

                    // Reviews Moderation.
                    Route::get('/reviews', [
                        ReviewController::class,
                        'index',
                    ]);

                    Route::get('/reviews/{review}', [
                        ReviewController::class,
                        'show',
                    ]);

                    Route::patch('/reviews/{review}/hide', [
                        ReviewController::class,
                        'hide',
                    ]);

                    Route::patch('/reviews/{review}/restore', [
                        ReviewController::class,
                        'restore',
                    ]);

                    // AI Admin Insights.
                    Route::prefix('ai-insights')->group(function () {

                        Route::get('/metrics', [
                            AiInsightsController::class,
                            'metrics',
                        ]);

                        Route::post('/generate', [
                            AiInsightsController::class,
                            'generate',
                        ])->middleware('throttle:3,1,admin-insights');

                        Route::get('/reports', [
                            AiInsightsController::class,
                            'index',
                        ]);

                        Route::get('/reports/{report}', [
                            AiInsightsController::class,
                            'show',
                        ])->whereNumber('report');
                    });
                });

            // Student Routes.
            Route::prefix('student')
                ->middleware('role:student')
                ->group(function () {

                    Route::get('/access-check', function () {
                        return response()->json([
                            'message' => 'Student access granted.',
                        ]);
                    });
                });

            // Approved Instructor Routes.
            Route::prefix('instructor')
                ->middleware([
                    'role:instructor',
                    'instructor.approved',
                ])
                ->group(function () {

                    Route::get('/access-check', function () {
                        return response()->json([
                            'message' => 'Instructor access granted.',
                        ]);
                    });
                });
        });
    });
});
// DEV4
require __DIR__.'/career.php';
require __DIR__.'/mock-interview.php';

// DEV3
require __DIR__.'/instructor.php';

// DEV5
require __DIR__.'/student.php';
