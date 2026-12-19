<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Enrollment;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use App\Services\Learning\InstructorContentAccess;
use App\Services\Learning\PublishedQuizContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InstructorIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_local_paid_course_flows_from_instructor_approval_to_student_result_and_reporting(): void
    {
        Storage::fake('local');
        Http::preventStrayRequests();
        config([
            'services.gemini.key' => 'local-test-key',
            'services.gemini.model' => null,
            'services.gemini.models' => ['local-test-model'],
            'services.gemini.base_url' => 'https://gemini.test/v1beta',
        ]);
        Http::fake(['gemini.test/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP',
            'content' => ['parts' => [['text' => json_encode(['questions' => [[
                'question' => 'What records a snapshot?',
                'type' => 'mcq',
                'options' => ['A commit', 'A remote'],
                'answer' => 'A commit',
                'marks' => 2,
                'explanation' => 'A commit records a snapshot of the project.',
            ]]])]]],
        ]]])]);

        $instructor = User::factory()->pendingInstructor()->create();
        $student = User::factory()->student()->create();
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->patchJson("/api/admin/instructors/{$instructor->id}/approve")->assertSuccessful();

        Sanctum::actingAs($instructor->refresh());
        $courseId = $this->postJson('/api/instructor/courses', [
            'title' => 'Git from first commit', 'description' => 'Practice making commits.',
            'level' => 'beginner', 'price' => 25, 'is_free' => false, 'category_id' => Category::factory()->create()->id,
        ])->assertCreated()->json('data.id');
        $authoring = "/api/instructor/courses/{$courseId}";
        $sectionId = $this->postJson($authoring.'/sections', ['title' => 'Working with Git'])->assertCreated()->json('data.id');
        $lessonId = $this->postJson($authoring."/sections/{$sectionId}/lessons", [
            'title' => 'Create a commit', 'duration_seconds' => 60, 'content' => 'A commit records a snapshot of your project.',
        ])->assertCreated()->json('data.id');
        $draft = $this->postJson($authoring.'/generate-quiz', [
            'lesson_id' => $lessonId, 'count' => 1, 'types' => ['mcq'], 'difficulty' => 'beginner',
        ])->assertOk()->json('data');
        Http::assertSent(fn (Request $request) => str_contains($request['contents'][0]['parts'][0]['text'], 'A commit records a snapshot')
            && str_contains($request->url(), '/models/local-test-model:generateContent')
            && $request['generationConfig']['responseSchema']['type'] === 'OBJECT');

        $quizId = $this->postJson('/api/instructor/quizzes/generated', [
            'title' => 'Create a commit quiz', 'type' => 'course', 'course_id' => $courseId, 'lesson_id' => $lessonId,
            'passing_grade' => 60, 'questions' => $draft,
        ])->assertCreated()->assertJsonPath('data.is_published', false)->json('data.id');
        $this->postJson("/api/instructor/quizzes/{$quizId}/publish")->assertOk();
        $this->postJson($authoring.'/publish')->assertOk();

        Sanctum::actingAs($student);
        $this->getJson('/api/instructor-content/courses?search=Git%20from%20first%20commit')
            ->assertOk()->assertJsonPath('data.0.id', $courseId);
        $this->getJson("/api/courses/{$courseId}/preview")->assertOk()
            ->assertJsonMissingPath('sections.0.lessons.0.content');

        // Stand in for DEV 2's local verified webhook and Enrollment write.
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'pending', 'total' => 25]);
        $item = OrderItem::factory()->create(['order_id' => $order->id, 'course_id' => $courseId, 'price' => 25]);
        $learning = "/api/learning/courses/{$courseId}";
        $quizQuestions = "/api/learning/quizzes/{$quizId}/questions";
        $this->getJson($learning.'/curriculum')->assertForbidden();
        $this->getJson($quizQuestions)->assertForbidden();
        $enrollment = DB::transaction(function () use ($order, $item, $student, $courseId): Enrollment {
            $order->update(['status' => 'paid', 'paid_at' => now()]);

            return Enrollment::create(['user_id' => $student->id, 'course_id' => $courseId, 'order_item_id' => $item->id, 'status' => 'active']);
        });

        $this->getJson($learning.'/curriculum')->assertOk()
            ->assertJsonPath('enrollment.id', $enrollment->id)->assertJsonPath('quizzes.0.id', $quizId);
        $this->getJson($learning."/lessons/{$lessonId}")->assertOk()
            ->assertJsonPath('data.content', 'A commit records a snapshot of your project.');
        $this->getJson($quizQuestions)->assertOk()->assertJsonMissingPath('data.questions.0.correct_answer')
            ->assertJsonMissingPath('data.questions.0.explanation');

        // Stand in for DEV 5's progress and grading writes while exercising DEV 3's shared services.
        $quiz = Quiz::findOrFail($quizId);
        $current = app(InstructorContentAccess::class)->eligibleEnrollment($student, $quiz->course);
        $this->assertTrue($current->is($enrollment));
        $current->lessonProgress()->create(['lesson_id' => $lessonId, 'watched_seconds' => 60, 'completed_at' => now()]);
        $current->update(['last_lesson_id' => $lessonId]);
        $attempt = DB::transaction(function () use ($student, $quiz): QuizAttempt {
            $content = app(PublishedQuizContent::class);
            $snapshot = $content->snapshotForAttempt($student, $quiz);
            $answer = $content->forStudent($snapshot)[0]['options'][0];
            $total = (float) $snapshot[0]['marks'];
            $score = in_array($answer, $snapshot[0]['correct_answer'], true) ? $total : 0;

            return $quiz->attempts()->create([
                'user_id' => $student->id, 'question_snapshot' => $snapshot,
                'answers' => [['question_id' => $snapshot[0]['id'], 'answer' => $answer]],
                'status' => 'graded', 'score' => $score, 'total_marks' => $total,
                'passed' => $score / $total * 100 >= (float) $quiz->passing_grade, 'started_at' => now(), 'submitted_at' => now(),
            ]);
        });

        Sanctum::actingAs($instructor);
        $this->getJson("/api/instructor/students/{$enrollment->id}")->assertOk()
            ->assertJsonPath('data.completed_lessons', 1)
            ->assertJsonPath('data.attempts.data.0.id', $attempt->id)
            ->assertJsonPath('data.attempts.data.0.passed', true)
            ->assertJsonPath('data.attempts.data.0.score', '2.00')
            ->assertJsonMissingPath('data.attempts.data.0.question_snapshot');
        $this->getJson("/api/instructor/earnings?course_id={$courseId}")->assertOk()->assertJsonPath('per_course.0.total', 25);
    }

    public function test_free_enrollment_retains_private_course_media_when_the_course_is_unpublished(): void
    {
        Storage::fake('local');
        $instructor = User::factory()->approvedInstructor()->create();
        $student = User::factory()->student()->create();
        Sanctum::actingAs($instructor);
        $courseId = $this->postJson('/api/instructor/courses', [
            'title' => 'Free course', 'description' => 'Free course content.',
            'level' => 'beginner', 'price' => 0, 'is_free' => true, 'category_id' => Category::factory()->create()->id,
        ])->assertCreated()->json('data.id');
        $authoring = "/api/instructor/courses/{$courseId}";
        $thumbnail = $this->postJson($authoring.'/thumbnail', ['thumbnail' => UploadedFile::fake()->image('cover.png')])
            ->assertOk()->json('data.thumbnail_url');
        $sectionId = $this->postJson($authoring.'/sections', ['title' => 'Start'])->assertCreated()->json('data.id');
        $lessonId = $this->postJson($authoring."/sections/{$sectionId}/lessons", [
            'title' => 'First lesson', 'duration_seconds' => 30, 'content' => 'Free lesson text.',
        ])->assertCreated()->json('data.id');
        $this->postJson($authoring.'/publish')->assertOk();

        Sanctum::actingAs($student);
        $this->getJson("/api/learning/courses/{$courseId}/lessons/{$lessonId}")->assertForbidden();
        $enrollment = Enrollment::create(['user_id' => $student->id, 'course_id' => $courseId, 'status' => 'active']);
        $this->get($thumbnail)->assertOk();

        Sanctum::actingAs($instructor);
        $this->postJson($authoring.'/unpublish')->assertOk();

        Sanctum::actingAs($student);
        $this->get($thumbnail)->assertOk()->assertHeader('Cache-Control', 'no-store, private');
        $this->getJson("/api/learning/courses/{$courseId}/lessons/{$lessonId}")->assertOk();
        $this->getJson("/api/courses/{$courseId}/preview")->assertNotFound();
        $enrollment->update(['status' => 'revoked']);
        $this->get($thumbnail)->assertNotFound();
    }
}
