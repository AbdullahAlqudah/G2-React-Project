<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->text('description')->nullable();
            $t->timestamps();
        });
        Schema::create('career_paths', function (Blueprint $t) {
            $t->id();
            $t->string('title')->unique();
            $t->text('description');
            $t->timestamps();
        });
        Schema::create('skills', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->text('description')->nullable();
            $t->timestamps();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->string('phone')->nullable();
            $t->string('avatar')->nullable();
            $t->text('bio')->nullable();
            $t->string('cv_path')->nullable();
            $t->enum('role', ['student', 'instructor', 'admin'])->default('student');
            $t->enum('status', ['active', 'blocked'])->default('active');
            $t->enum('instructor_status', ['pending', 'approved', 'rejected', 'suspended'])->nullable();
            $t->text('rejection_reason')->nullable();
            $t->foreignId('career_path_id')->nullable()->constrained()->nullOnDelete();
            $t->softDeletes();
        });
        Schema::create('career_path_skill', function (Blueprint $t) {
            $t->foreignId('career_path_id')->constrained()->cascadeOnDelete();
            $t->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $t->enum('required_level', ['beginner', 'intermediate', 'advanced'])->default('beginner');
            $t->primary(['career_path_id', 'skill_id']);
        });
        Schema::create('courses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('instructor_id')->constrained('users')->restrictOnDelete();
            $t->foreignId('category_id')->constrained()->restrictOnDelete();
            $t->string('title');
            $t->text('description');
            $t->string('thumbnail')->nullable();
            $t->decimal('price', 10, 2)->default(0);
            $t->enum('level', ['beginner', 'intermediate', 'advanced']);
            $t->enum('status', ['draft', 'published', 'suspended'])->default('draft');
            $t->timestamps();
            $t->softDeletes();
        });
        Schema::create('course_skill', function (Blueprint $t) {
            $t->foreignId('course_id')->constrained()->cascadeOnDelete();
            $t->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $t->primary(['course_id', 'skill_id']);
        });
        Schema::create('sections', function (Blueprint $t) {
            $t->id();
            $t->foreignId('course_id')->constrained()->cascadeOnDelete();
            $t->string('title');
            $t->unsignedInteger('position')->default(0);
            $t->timestamps();
        });
        Schema::create('lessons', function (Blueprint $t) {
            $t->id();
            $t->foreignId('section_id')->constrained()->cascadeOnDelete();
            $t->string('title');
            $t->longText('content')->nullable();
            $t->string('video_path')->nullable();
            $t->json('materials')->nullable();
            $t->unsignedInteger('duration_seconds')->default(0);
            $t->unsignedInteger('position')->default(0);
            $t->boolean('is_preview')->default(false);
            $t->timestamps();
        });
        Schema::create('quizzes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('course_id')->nullable()->constrained()->cascadeOnDelete();
            $t->foreignId('lesson_id')->nullable()->constrained()->cascadeOnDelete();
            $t->foreignId('career_path_id')->nullable()->constrained()->cascadeOnDelete();
            $t->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $t->string('title');
            $t->text('instructions')->nullable();
            $t->enum('type', ['course', 'placement']);
            $t->unsignedInteger('duration_minutes')->nullable();
            $t->decimal('passing_grade', 5, 2)->default(60);
            $t->boolean('is_published')->default(false);
            $t->timestamps();
        });
        Schema::create('questions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('quiz_id')->nullable()->constrained()->cascadeOnDelete();
            $t->foreignId('skill_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $t->text('question');
            $t->enum('type', ['mcq', 'true_false', 'written']);
            $t->json('options')->nullable();
            $t->json('correct_answer')->nullable();
            $t->text('grading_criteria')->nullable();
            $t->text('explanation')->nullable();
            $t->decimal('marks', 8, 2)->default(1);
            $t->enum('difficulty', ['beginner', 'intermediate', 'advanced'])->default('beginner');
            $t->boolean('is_ai_generated')->default(false);
            $t->timestamps();
        });
        Schema::create('saved_courses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('course_id')->constrained()->cascadeOnDelete();
            $t->enum('type', ['cart', 'wishlist']);
            $t->unique(['user_id', 'course_id', 'type']);
            $t->timestamps();
        });
        Schema::create('orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->decimal('total', 12, 2);
            $t->char('currency', 3)->default('USD');
            $t->enum('status', ['pending', 'paid', 'failed', 'cancelled', 'refunded'])->default('pending');
            $t->string('stripe_session_id')->nullable()->unique();
            $t->string('stripe_payment_intent_id')->nullable()->unique();
            $t->timestamp('paid_at')->nullable();
            $t->timestamps();
        });
        Schema::create('order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained()->cascadeOnDelete();
            $t->foreignId('course_id')->constrained()->restrictOnDelete();
            $t->decimal('price', 10, 2);
            $t->unique(['order_id', 'course_id']);
            $t->timestamps();
        });
        Schema::create('enrollments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->foreignId('course_id')->constrained()->restrictOnDelete();
            $t->foreignId('order_item_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $t->foreignId('last_lesson_id')->nullable()->constrained('lessons')->nullOnDelete();
            $t->enum('status', ['active', 'completed', 'revoked'])->default('active');
            $t->timestamp('completed_at')->nullable();
            $t->string('certificate_code')->nullable()->unique();
            $t->timestamp('certificate_issued_at')->nullable();
            $t->unique(['user_id', 'course_id']);
            $t->timestamps();
        });
        Schema::create('reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->foreignId('course_id')->nullable()->constrained()->cascadeOnDelete();
            $t->foreignId('instructor_id')->nullable()->constrained('users')->cascadeOnDelete();
            $t->unsignedTinyInteger('rating');
            $t->text('comment')->nullable();
            $t->boolean('is_hidden')->default(false);
            $t->unique(['user_id', 'course_id']);
            $t->unique(['user_id', 'instructor_id']);
            $t->timestamps();
        });
        Schema::create('lesson_progress', function (Blueprint $t) {
            $t->id();
            $t->foreignId('enrollment_id')->constrained()->cascadeOnDelete();
            $t->foreignId('lesson_id')->constrained()->cascadeOnDelete();
            $t->unsignedInteger('watched_seconds')->default(0);
            $t->timestamp('completed_at')->nullable();
            $t->unique(['enrollment_id', 'lesson_id']);
            $t->timestamps();
        });
        Schema::create('quiz_attempts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->restrictOnDelete();
            $t->foreignId('quiz_id')->constrained()->restrictOnDelete();
            $t->json('question_snapshot');
            $t->json('answers')->nullable();
            $t->json('skill_scores')->nullable();
            $t->json('ai_feedback')->nullable();
            $t->decimal('score', 8, 2)->nullable();
            $t->decimal('total_marks', 8, 2)->nullable();
            $t->boolean('passed')->nullable();
            $t->enum('status', ['started', 'submitted', 'graded'])->default('started');
            $t->timestamp('started_at')->nullable();
            $t->timestamp('submitted_at')->nullable();
            $t->timestamps();
        });
        Schema::create('ai_sessions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('course_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('lesson_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('career_path_id')->nullable()->constrained()->nullOnDelete();
            $t->enum('type', ['skill_gap', 'mock_interview', 'study_chat', 'admin_insights', 'course_recommendations']);
            $t->json('input')->nullable();
            $t->json('result')->nullable();
            $t->enum('status', ['pending', 'in_progress', 'completed', 'failed'])->default('pending');
            $t->timestamps();
            $t->index(['user_id', 'type']);
        });
        Schema::create('roadmaps', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('career_path_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('ai_session_id')->nullable()->constrained()->nullOnDelete();
            $t->string('title');
            $t->json('steps');
            $t->enum('status', ['active', 'completed', 'archived'])->default('active');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['roadmaps', 'ai_sessions', 'quiz_attempts', 'lesson_progress', 'reviews', 'enrollments', 'order_items', 'orders', 'saved_courses', 'questions', 'quizzes', 'lessons', 'sections', 'course_skill', 'courses', 'career_path_skill'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('career_path_id');
            $t->dropSoftDeletes();
            $t->dropColumn(['phone', 'avatar', 'bio', 'cv_path', 'role', 'status', 'instructor_status', 'rejection_reason']);
        });
        foreach (['skills', 'career_paths', 'categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
