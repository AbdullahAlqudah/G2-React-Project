<?php

namespace Tests\Feature;

use App\Events\CoursePublished;
use App\Events\CourseUnpublished;
use App\Models\CareerPath;
use App\Models\Category;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Review;
use App\Models\Section;
use App\Models\Skill;
use App\Models\User;
use App\Services\Learning\PublishedQuizContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InstructorWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_content_routes_require_verified_email_even_after_instructor_approval(): void
    {
        $instructor = User::factory()->approvedInstructor()->unverified()->create();
        Sanctum::actingAs($instructor);
        $this->getJson('/api/instructor/dashboard')->assertForbidden();
        $this->getJson('/api/instructor/question-bank')->assertForbidden();
        $this->postJson('/api/instructor/question-bank', [])->assertForbidden();

        $instructor->forceFill(['email_verified_at' => now()])->save();
        $this->getJson('/api/instructor/dashboard')->assertOk();

        $careerPath = CareerPath::factory()->create();
        Sanctum::actingAs(User::factory()->student()->unverified()->create());
        $this->getJson("/api/learning/career-paths/{$careerPath->id}/placement-quizzes")->assertForbidden();
    }

    public function test_course_crud_is_scoped_and_publishing_updates_the_catalog(): void
    {
        Event::fake([CoursePublished::class, CourseUnpublished::class]);
        $category = Category::factory()->create();
        $skill = Skill::factory()->create();
        $fields = ['title' => 'Git Basics', 'description' => 'Practice commits.', 'category_id' => $category->id,
            'skill_ids' => [$skill->id], 'price' => '0.00', 'is_free' => true, 'level' => 'beginner'];

        $this->postJson('/api/instructor/courses', $fields)->assertUnauthorized();
        Sanctum::actingAs(User::factory()->pendingInstructor()->create());
        $this->postJson('/api/instructor/courses', $fields)->assertForbidden();

        $owner = User::factory()->approvedInstructor()->create();
        Sanctum::actingAs($owner);
        $this->postJson('/api/instructor/courses', [])->assertUnprocessable()->assertJsonValidationErrors('title');
        $this->postJson('/api/instructor/courses', [...$fields, 'is_free' => false])->assertUnprocessable()->assertJsonValidationErrors('price');
        $id = $this->postJson('/api/instructor/courses', $fields)->assertCreated()->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.skills.0.id', $skill->id)->json('data.id');
        $path = "/api/instructor/courses/{$id}";

        $other = Course::factory()->draft()->create([
            'title' => 'Python Basics',
            'description' => 'Learn Python programming.',
        ]);
        $this->getJson('/api/instructor/courses?search=Git&status=draft')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson("/api/instructor/courses/{$other->id}")->assertForbidden();
        $this->putJson("/api/instructor/courses/{$other->id}", $fields)->assertForbidden();
        $this->putJson($path, [...$fields, 'title' => 'Git for Teams'])->assertOk()->assertJsonPath('data.title', 'Git for Teams');
        $this->deleteJson($path.'/skills', ['skill_ids' => [$skill->id]])->assertOk()->assertJsonCount(0, 'data.skills');
        $this->postJson($path.'/skills', ['skill_ids' => [$skill->id]])->assertOk()->assertJsonCount(1, 'data.skills');
        $this->postJson($path.'/categories', ['category_id' => Category::factory()->create()->id])->assertOk();
        $this->getJson("/api/courses/{$id}/preview")->assertOk();
        $this->postJson($path.'/publish')->assertUnprocessable()->assertJsonValidationErrors('sections');

        $section = Section::factory()->create(['course_id' => $id]);
        Lesson::factory()->create(['section_id' => $section->id]);
        $this->postJson($path.'/publish')->assertOk()->assertJsonPath('data.status', 'published');
        Event::assertDispatched(CoursePublished::class);
        $this->getJson('/api/instructor-content/courses?search=Git')->assertOk()->assertJsonPath('data.0.id', $id);
        $this->postJson($path.'/unpublish')->assertOk()->assertJsonPath('data.status', 'draft');
        Event::assertDispatched(CourseUnpublished::class);
        $this->getJson('/api/instructor-content/courses?search=Git')->assertOk()->assertJsonCount(0, 'data');
        $this->deleteJson($path)->assertOk();
        $this->assertSoftDeleted('courses', ['id' => $id]);
    }

    public function test_curriculum_reorder_asset_lifecycle_and_learning_access(): void
    {
        Storage::fake('local');
        $instructor = User::factory()->approvedInstructor()->create();
        $course = Course::factory()->create(['instructor_id' => $instructor->id, 'status' => 'draft']);
        $base = "/api/instructor/courses/{$course->id}";
        Sanctum::actingAs($instructor);

        $this->postJson($base.'/thumbnail', ['thumbnail' => UploadedFile::fake()->create('invalid.txt')])->assertUnprocessable();
        $this->postJson($base.'/thumbnail', ['thumbnail' => UploadedFile::fake()->image('cover.png')])->assertOk();
        $this->get("/api/instructor-content/courses/{$course->id}/thumbnail")->assertOk();
        $a = $this->postJson($base.'/sections', ['title' => 'Getting Started'])->assertCreated()->json('data.id');
        $b = $this->postJson($base.'/sections', ['title' => 'Advanced'])->assertCreated()->json('data.id');
        $this->putJson($base.'/sections/reorder', ['ids' => [$b]])->assertUnprocessable();
        $this->putJson($base.'/sections/reorder', ['ids' => [$b, $a]])->assertNoContent();
        $this->getJson($base.'/sections')->assertJsonPath('data.0.id', $b);
        $this->putJson($base."/sections/{$a}", ['title' => 'Introduction'])->assertOk();

        $lessons = $base."/sections/{$a}/lessons";
        $fields = ['title' => 'First Commit', 'duration_seconds' => 90, 'content' => 'Private lesson text'];
        $id = $this->postJson($lessons, $fields)->assertCreated()->json('data.id');
        $second = $this->postJson($lessons, [...$fields, 'title' => 'Branches'])->assertCreated()->json('data.id');
        $this->putJson($lessons.'/reorder', ['ids' => [$second, $id]])->assertNoContent();
        $this->getJson($lessons)->assertJsonPath('data.0.id', $second);
        $otherSection = Section::factory()->create();
        $this->putJson($lessons.'/'.$id, [...$fields, 'section_id' => $otherSection->id])->assertNotFound();

        $url = $lessons."/{$id}/materials/pdf";
        $material = $this->postJson($url, ['file' => UploadedFile::fake()->create('slides.pdf', 2, 'application/pdf')])
            ->assertOk()->json('data.materials.0');
        $stale = Lesson::findOrFail($id)->materials[0]['path'];
        $this->postJson($url.'/'.$material['id'], ['file' => UploadedFile::fake()->create('new.pdf', 2, 'application/pdf')])
            ->assertOk()->assertJsonPath('data.materials.0.name', 'new.pdf');
        Storage::disk('local')->assertMissing($stale);
        $this->postJson($base.'/publish')->assertOk();

        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);
        $this->getJson("/api/courses/{$course->id}/preview")->assertOk()->assertJsonMissingPath('sections.0.lessons.0.content');
        $this->getJson("/api/learning/courses/{$course->id}/lessons/{$id}")->assertForbidden();
        $this->get($material['url'])->assertForbidden();
        $enrollment = Enrollment::factory()->create(['course_id' => $course->id, 'user_id' => $student->id, 'status' => 'active']);
        $this->getJson("/api/learning/courses/{$course->id}/curriculum")->assertOk()->assertJsonPath('sections.0.id', $b);
        $this->getJson("/api/learning/courses/{$course->id}/lessons/{$id}")->assertOk()->assertJsonPath('data.content', $fields['content']);
        $this->get($material['url'])->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('Cache-Control', 'no-store, private');
        LessonProgress::factory()->create(['enrollment_id' => $enrollment->id, 'lesson_id' => $id, 'completed_at' => now()]);

        Sanctum::actingAs($instructor);
        $this->deleteJson($url.'/'.$material['id'])->assertOk()->assertJsonCount(0, 'data.materials');
        $this->deleteJson($lessons.'/'.$id)->assertConflict();
        $this->deleteJson($lessons.'/'.$second)->assertConflict();

        $this->assertDatabaseHas('lessons', [
            'id' => $second,
        ]);
        $this->deleteJson($base."/sections/{$b}")->assertNoContent();
    }

    public function test_quiz_and_placement_authoring_keep_answer_keys_inside_the_grading_snapshot(): void
    {
        $owner = User::factory()->approvedInstructor()->create();
        Sanctum::actingAs($owner);
        $course = Course::factory()->create(['instructor_id' => $owner->id, 'status' => 'published']);
        $settings = ['title' => 'Git quiz', 'type' => 'course', 'course_id' => $course->id, 'passing_grade' => 60];
        $quizId = $this->postJson('/api/instructor/quizzes', $settings)->assertCreated()->json('data.id');
        $url = "/api/instructor/quizzes/{$quizId}";
        $mcq = ['type' => 'mcq', 'question' => 'What records changes?', 'options' => ['A commit', 'A branch'],
            'correct_answer' => ['A commit'], 'marks' => 2.5, 'difficulty' => 'beginner', 'explanation' => 'A commit preserves a snapshot.'];
        $this->postJson($url.'/publish')->assertUnprocessable();
        $this->postJson($url.'/questions', [...$mcq, 'correct_answer' => ['A tag']])->assertUnprocessable();
        $bank = $this->postJson('/api/instructor/question-bank', $mcq)->assertCreated()->json('data.id');
        $this->postJson($url.'/questions/import', ['question_id' => $bank])->assertCreated();
        $this->postJson($url.'/questions', ['type' => 'written', 'question' => 'Explain a commit.', 'grading_criteria' => 'Explain snapshots.',
            'marks' => 3, 'difficulty' => 'intermediate'])->assertCreated();
        $this->postJson($url.'/publish')->assertOk()->assertJsonPath('data.total_marks', 5.5);
        $this->postJson($url.'/questions', $mcq)->assertConflict();

        $path = CareerPath::factory()->create();
        $placement = $this->postJson('/api/instructor/quizzes', [
            'title' => 'Git placement', 'type' => 'placement', 'career_path_id' => $path->id, 'passing_grade' => 60,
        ])->assertCreated()->json('data.id');
        $placementUrl = "/api/instructor/quizzes/{$placement}";
        $this->postJson($placementUrl.'/questions', $mcq)->assertUnprocessable()->assertJsonValidationErrors('skill_id');
        $this->postJson($placementUrl.'/questions', ['type' => 'true_false', 'question' => 'Git records history.', 'correct_answer' => [true],
            'marks' => 1, 'difficulty' => 'beginner', 'skill_id' => Skill::factory()->create()->id])->assertCreated();
        $this->postJson($placementUrl.'/publish')->assertOk();

        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);
        $studentQuiz = "/api/learning/quizzes/{$quizId}/questions";
        $this->getJson($studentQuiz)->assertForbidden();
        Enrollment::factory()->create(['course_id' => $course->id, 'user_id' => $student->id, 'status' => 'active']);
        $this->getJson($studentQuiz)->assertOk()->assertJsonPath('data.questions.0.options.0', 'A commit')
            ->assertJsonMissingPath('data.questions.0.correct_answer')->assertJsonMissingPath('data.questions.0.explanation')
            ->assertJsonMissingPath('data.questions.1.grading_criteria');
        $this->getJson("/api/learning/career-paths/{$path->id}/placement-quizzes")->assertJsonPath('data.0.id', $placement);
        $this->getJson("/api/learning/quizzes/{$placement}/questions")->assertJsonPath('data.questions.0.options.0', true)
            ->assertJsonMissingPath('data.questions.0.correct_answer');
        $this->getJson($url)->assertForbidden();
        $content = app(PublishedQuizContent::class);
        $attempt = DB::transaction(function () use ($content, $student, $quizId): QuizAttempt {
            $snapshot = $content->snapshotForAttempt($student, Quiz::findOrFail($quizId));

            return QuizAttempt::factory()->create(['quiz_id' => $quizId, 'user_id' => $student->id, 'question_snapshot' => $snapshot]);
        });
        $this->assertSame(['A commit'], $attempt->question_snapshot[0]['correct_answer']);
        $this->assertSame($student->id, $attempt->user_id);
        $this->assertArrayNotHasKey('correct_answer', $content->forStudent($attempt->question_snapshot)[0]);
        $this->assertArrayNotHasKey('grading_criteria', $content->forStudent($attempt->question_snapshot)[1]);

        Sanctum::actingAs($owner);
        $this->postJson($url.'/unpublish')->assertOk();
        $this->putJson($url.'/questions/'.$attempt->question_snapshot[0]['id'], [
            ...$mcq, 'correct_answer' => ['A branch'],
        ])->assertOk();
        $this->assertSame(['A commit'], $attempt->fresh()->question_snapshot[0]['correct_answer']);
        $this->deleteJson($url)->assertConflict();
    }

    public function test_learning_checks_linked_payment_and_public_preview_only_serves_marked_lessons(): void
    {
        $owner = User::factory()->approvedInstructor()->create();
        $course = Course::factory()->create(['instructor_id' => $owner->id, 'status' => 'published', 'price' => 49]);
        $section = Section::factory()->create(['course_id' => $course->id]);
        $preview = Lesson::factory()->create(['section_id' => $section->id, 'is_preview' => true]);
        $private = Lesson::factory()->create(['section_id' => $section->id, 'is_preview' => false]);
        $publicPath = "/api/courses/{$course->id}/preview/lessons/";
        $this->getJson($publicPath.$preview->id)->assertOk()->assertJsonPath('data.content', $preview->content)
            ->assertJsonMissingPath('data.materials');
        $this->getJson($publicPath.$private->id)->assertNotFound();

        $student = User::factory()->student()->create();
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'pending', 'paid_at' => null]);
        $item = OrderItem::factory()->create(['course_id' => $course->id, 'order_id' => $order->id, 'price' => 49]);
        $enrollment = Enrollment::factory()->create(['course_id' => $course->id, 'user_id' => $student->id,
            'order_item_id' => $item->id, 'status' => 'active']);
        Sanctum::actingAs($student);
        $lessonPath = "/api/learning/courses/{$course->id}/lessons/{$private->id}";
        $this->getJson($lessonPath)->assertForbidden();
        $order->update(['status' => 'paid', 'paid_at' => now()]);
        $this->getJson($lessonPath)->assertOk();
        $enrollment->update(['last_lesson_id' => $private->id]);
        $this->getJson("/api/learning/courses/{$course->id}/curriculum")
            ->assertOk()->assertJsonPath('enrollment.id', $enrollment->id)
            ->assertJsonPath('enrollment.last_lesson_id', $private->id)
            ->assertJsonMissingPath('enrollment.order_item_id');
        $course->update(['status' => 'draft']);
        $this->getJson($publicPath.$preview->id)->assertNotFound();
        $this->getJson($lessonPath)->assertOk();
        $enrollment->update(['status' => 'revoked']);
        $this->getJson($lessonPath)->assertForbidden();
    }

    public function test_admin_moderation_updates_marketplace_and_course_player_from_the_same_status(): void
    {
        Event::fake([CoursePublished::class, CourseUnpublished::class]);

        $owner = User::factory()->approvedInstructor()->create();
        $admin = User::factory()->admin()->create();
        $student = User::factory()->student()->create();

        $course = Course::factory()->published()->create([
            'instructor_id' => $owner->id,
        ]);

        $section = Section::factory()->create([
            'course_id' => $course->id,
        ]);

        $lesson = Lesson::factory()->create([
            'section_id' => $section->id,
        ]);

        Enrollment::factory()->create([
            'course_id' => $course->id,
            'user_id' => $student->id,
            'status' => 'active',
        ]);

        $adminPath = "/api/admin/courses/{$course->id}";
        $instructorPath = "/api/instructor/courses/{$course->id}";
        $lessonPath = "/api/learning/courses/{$course->id}/lessons/{$lesson->id}";
        $previewPath = "/api/courses/{$course->id}/preview";

        $payload = [
            'reason' => 'Course requires improvements.',
            'block_existing_students' => false,
        ];

        Sanctum::actingAs($admin);

        $this->patchJson($adminPath.'/suspend')
            ->assertUnprocessable();

        $this->patchJson($adminPath.'/suspend', $payload)
            ->assertOk()
            ->assertJsonPath('data.status', 'suspended');

        $this->patchJson($adminPath.'/suspend', $payload)
            ->assertConflict();

        Event::assertDispatchedTimes(CourseUnpublished::class, 1);

        $this->patchJson($adminPath.'/approve')
            ->assertConflict();

        Sanctum::actingAs($student);

        $this->getJson($previewPath)->assertNotFound();
        $this->getJson($lessonPath)->assertOk();

        Sanctum::actingAs(User::factory()->student()->create());

        $this->getJson($lessonPath)->assertForbidden();

        Sanctum::actingAs($owner);

        $this->postJson($instructorPath.'/publish')
            ->assertConflict();

        $this->postJson($instructorPath.'/request-approval')
            ->assertOk()
            ->assertJsonPath('data.status', 'pending_approval');

        Sanctum::actingAs($admin);

        $this->patchJson($adminPath.'/reject', [
            'reason' => 'More improvements required.',
        ])->assertOk()->assertJsonPath('data.status', 'suspended');

        Sanctum::actingAs($owner);

        $this->postJson($instructorPath.'/request-approval')
            ->assertOk();

        Sanctum::actingAs($admin);

        $this->patchJson($adminPath.'/approve')
            ->assertOk()
            ->assertJsonPath('data.status', 'published');

        Event::assertDispatched(CoursePublished::class);

        Sanctum::actingAs($student);

        $this->getJson($previewPath)->assertOk();
        $this->getJson($lessonPath)->assertOk();

        Sanctum::actingAs($admin);

        $this->patchJson($adminPath.'/suspend', [
            'reason' => 'Serious policy violation.',
            'block_existing_students' => true,
        ])->assertOk();

        Sanctum::actingAs($student);

        $this->getJson($lessonPath)->assertForbidden();

        $this->assertDatabaseHas('enrollments', [
            'course_id' => $course->id,
            'user_id' => $student->id,
            'status' => 'active',
        ]);
    }

    public function test_generation_validates_gemini_output_and_persists_only_a_reviewed_draft(): void
    {
        $instructor = User::factory()->approvedInstructor()->create();
        Sanctum::actingAs($instructor);
        $course = Course::factory()->create(['instructor_id' => $instructor->id]);
        $url = "/api/instructor/courses/{$course->id}/generate-quiz";
        $settings = ['count' => 1, 'types' => ['mcq'], 'difficulty' => 'beginner'];
        config(['services.gemini.key' => null]);
        $this->postJson($url, $settings)->assertServiceUnavailable();
        config([
            'services.gemini.key' => 'fake-test-key',
            'services.gemini.model' => 'gemini-test',
            'services.gemini.models' => ['gemini-test'],
            'services.gemini.base_url' => 'https://example.test/v1beta',
        ]);
        $question = ['question' => 'What briefly describes the course?', 'type' => 'mcq',
            'options' => ['A', 'B'], 'answer' => 'A', 'marks' => 1, 'explanation' => 'A matches the content.'];
        Http::fake(['example.test/*' => Http::sequence()->push([
            'candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode(['questions' => [$question]])]]]]],
        ])->push([
            'candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => '{"questions":[]}']]]]],
        ])->push([
            'candidates' => [['finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode([
                'questions' => [[...$question, 'explanation' => ' ']],
            ])]]]]],
        ])->pushStatus(429)]);

        $draft = $this->postJson($url, $settings)->assertOk()->assertJsonPath('data.0.correct_answer.0', 'A')->json('data');
        $this->assertDatabaseCount('quizzes', 0);
        $this->postJson($url, $settings)->assertStatus(502);
        $this->postJson($url, $settings)->assertStatus(502);
        $this->postJson($url, $settings)->assertStatus(429);
        $result = $this->postJson('/api/instructor/quizzes/generated', [
            'title' => 'Reviewed Quiz', 'type' => 'course', 'course_id' => $course->id,
            'passing_grade' => 60, 'questions' => $draft,
        ])->assertCreated()->assertJsonPath('data.is_published', false)->assertJsonPath('data.questions.0.is_ai_generated', true);
        $this->assertDatabaseHas('quizzes', ['id' => $result->json('data.id'), 'is_published' => false]);
    }

    public function test_reports_filter_by_owner_and_use_paid_sales_and_visible_reviews(): void
    {
        $instructor = User::factory()->approvedInstructor()->create();
        Sanctum::actingAs($instructor);
        $course = Course::factory()->create(['instructor_id' => $instructor->id]);
        $other = Course::factory()->create();
        $student = User::factory()->student()->create();
        $entry = Enrollment::factory()->create(['course_id' => $course->id, 'user_id' => $student->id, 'status' => 'active']);
        $foreign = Enrollment::factory()->create(['course_id' => $other->id, 'user_id' => $student->id, 'status' => 'active']);
        $lesson = Lesson::factory()->create(['section_id' => Section::factory()->create(['course_id' => $course->id])->id]);
        LessonProgress::factory()->create(['enrollment_id' => $entry->id, 'lesson_id' => $lesson->id, 'completed_at' => now()]);
        $quiz = Quiz::factory()->create(['course_id' => $course->id]);
        QuizAttempt::factory()->create(['quiz_id' => $quiz->id, 'user_id' => $student->id, 'score' => 4, 'total_marks' => 5]);
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'paid', 'paid_at' => now()]);
        OrderItem::factory()->create(['course_id' => $course->id, 'order_id' => $order->id, 'price' => 49]);
        OrderItem::factory()->create(['course_id' => $other->id, 'order_id' => $order->id, 'price' => 200]);
        OrderItem::factory()->create(['course_id' => $course->id, 'price' => 100,
            'order_id' => Order::factory()->create(['status' => 'refunded', 'paid_at' => now()])->id]);
        Review::factory()->create(['course_id' => $course->id, 'rating' => 5, 'is_hidden' => false]);
        Review::factory()->create(['course_id' => $course->id, 'rating' => 1, 'is_hidden' => true]);

        $this->getJson('/api/instructor/dashboard')->assertOk()->assertJsonPath('data.total_students', 1)
            ->assertJsonPath('data.total_courses', 1)->assertJsonPath('data.average_rating', 5)
            ->assertJsonPath('data.total_earnings.0.total', 49)->assertJsonPath('data.months.5.enrollments', 1);
        $this->getJson('/api/instructor/earnings?from='.now()->toDateString())->assertOk()
            ->assertJsonPath('data.total', 1)->assertJsonPath('per_course.0.total', 49);
        $this->getJson('/api/instructor/reviews?kind=course')->assertOk()->assertJsonPath('data.total', 1);
        $this->getJson('/api/instructor/students')->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.total_lessons', 1)->assertJsonPath('data.0.completed_lessons', 1)
            ->assertJsonPath('data.0.last_quiz_score', 80);
        $this->getJson("/api/instructor/students/{$entry->id}")->assertOk()->assertJsonPath('data.student.id', $student->id);
        $this->getJson("/api/instructor/students/{$foreign->id}")->assertForbidden();
    }
}
