<?php

namespace Tests\Feature;

use App\Models\CareerPath;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Question;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Roadmap;
use App\Models\Section;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use App\Models\AiSession;

class StudentProgressTest extends TestCase
{
    use RefreshDatabase;

    public function createApplication(): Application
    {
        $app = parent::createApplication();
        if ($app['config']->get('database.default') !== 'sqlite'
            || $app['config']->get('database.connections.sqlite.database') !== ':memory:'
            || ! in_array($app['config']->get('database.connections.sqlite.url'), [null, ''], true)) {
            throw new \RuntimeException('StudentProgressTest requires isolated SQLite :memory: without a database URL.');
        }
        return $app;
    }

    private function course(User $student): array
    {
        $course = Course::factory()->published()->free()->create();
        $lesson = Lesson::factory()->create(['section_id' => Section::factory()->create(['course_id' => $course->id])->id]);
        $enrollment = Enrollment::factory()->create(['user_id' => $student->id, 'course_id' => $course->id]);
        return [$course, $lesson, $enrollment];
    }

    public function test_completion_and_certificate_require_own_passed_quizzes_and_all_current_lessons(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson, $enrollment] = $this->course($student);
        $quiz = Quiz::factory()->create(['course_id' => $course->id, 'type' => 'course', 'lesson_id' => $lesson->id]);
        Quiz::factory()->create(['course_id' => $course->id, 'type' => 'course', 'is_published' => false]);
        $question = Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'marks' => 4, 'options' => ['A', 'B'], 'correct_answer' => ['A']]);
        $base = "/api/student/courses/{$course->id}";
        $this->getJson($base.'/completion')->assertUnauthorized();
        Sanctum::actingAs($student);
        $this->getJson($base.'/completion')->assertOk()->assertJsonPath('data.can_complete', false)
            ->assertJsonPath('data.required_quizzes', 1);
        $this->postJson($base.'/complete')->assertUnprocessable();
        $this->postJson($base.'/certificate')->assertUnprocessable();
        $this->patchJson($base."/lessons/{$lesson->id}/progress", ['action' => 'complete'])->assertOk();
        QuizAttempt::factory()->create(['quiz_id' => $quiz->id, 'passed' => true]); // Different student.
        QuizAttempt::factory()->create(['user_id' => $student->id, 'quiz_id' => $quiz->id, 'score' => 0, 'passed' => false]);
        QuizAttempt::factory()->create(['user_id' => $student->id, 'quiz_id' => $quiz->id, 'score' => null,
            'passed' => null, 'status' => 'submitted']);
        $this->getJson($base.'/completion')->assertOk()->assertJsonPath('data.lessons_completed', 1)
            ->assertJsonPath('data.passed_quizzes', 0);
        $this->postJson($base.'/complete')->assertUnprocessable();

        $attempt = $this->postJson("/api/student/quizzes/{$quiz->id}/start")->assertOk()->json('data.id');
        $this->patchJson("/api/student/quizzes/attempts/{$attempt}/answer", ['question_id' => $question->id, 'answer' => 'A'])->assertOk();
        $this->postJson("/api/student/quizzes/attempts/{$attempt}/submit")->assertOk()->assertJsonPath('data.passed', true);
        $this->getJson($base.'/completion')->assertOk()->assertJsonPath('data.can_complete', true);
        $completedAt = $this->postJson($base.'/complete')->assertOk()->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.can_issue_certificate', true)->json('data.completed_at');
        $this->postJson($base.'/complete')->assertOk()->assertJsonPath('data.completed_at', $completedAt);
        $certificate = $this->postJson($base.'/certificate')->assertOk()->assertJsonPath('data.course_id', $course->id)->json('data');
        $this->assertNotEmpty($certificate['code']);
        $this->postJson($base.'/certificate')->assertOk()->assertJsonPath('data.code', $certificate['code'])
            ->assertJsonPath('data.issued_at', $certificate['issued_at']);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.statistics.completed_courses', 1);
        $this->getJson('/api/student/certificates')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson('/api/student/certificates/'.$certificate['code'])->assertOk()->assertJsonPath('data.student_name', $student->name);
        $this->assertDatabaseHas('enrollments', ['id' => $enrollment->id, 'status' => 'completed', 'certificate_code' => $certificate['code']]);

        // New lessons don't undo a recorded historical achievement.
        Lesson::factory()->create(['section_id' => $lesson->section_id]);
        $this->postJson($base.'/complete')->assertOk()->assertJsonPath('data.completed_at', $completedAt);

        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson('/api/student/certificates/'.$certificate['code'])->assertNotFound();
        $this->getJson('/api/student/certificates')->assertOk()->assertJsonPath('meta.total', 0);
        $this->postJson($base.'/certificate')->assertForbidden();
    }

    public function test_empty_course_and_revoked_or_refunded_entitlement_cannot_issue(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson, $enrollment] = $this->course($student);
        Sanctum::actingAs($student);
        $base = "/api/student/courses/{$course->id}";
        $lesson->delete();
        $this->postJson($base.'/complete')->assertUnprocessable();
        $enrollment->update(['status' => 'completed', 'completed_at' => now()]);
        $code = $this->postJson($base.'/certificate')->assertOk()->json('data.code');
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'paid', 'paid_at' => now()]);
        $item = OrderItem::factory()->create(['order_id' => $order->id, 'course_id' => $course->id]);
        $enrollment->update(['order_item_id' => $item->id]);
        $order->update(['status' => 'refunded']);
        $this->getJson($base.'/completion')->assertForbidden();
        $this->postJson($base.'/certificate')->assertForbidden();
        $this->getJson('/api/student/certificates/'.$code)->assertNotFound();
        $order->update(['status' => 'paid']);
        $enrollment->update(['status' => 'revoked']);
        $this->getJson('/api/student/certificates')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_roadmap_ownership_status_and_course_links_are_derived_from_enrollment(): void
    {
        $student = User::factory()->student()->create();
        [$course, $lesson, $enrollment] = $this->course($student);
        $roadmap = Roadmap::factory()->create(['user_id' => $student->id, 'steps' => [
            ['id' => 'learn', 'title' => 'Read concepts', 'status' => 'pending', 'extra' => 'preserved'],
            ['id' => 'course', 'title' => 'Finish course', 'course_id' => $course->id, 'status' => 'completed'],
        ]]);
        $foreign = Roadmap::factory()->create();
        $archived = Roadmap::factory()->create(['user_id' => $student->id, 'status' => 'archived']);
        Sanctum::actingAs($student);
        $result = $this->getJson('/api/student/roadmaps')->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.steps.1.status', 'in_progress')->assertJsonPath('data.0.steps.1.can_update', false)
            ->assertJsonPath('data.0.percentage', 0)->json('data.0');
        $url = "/api/student/roadmaps/{$roadmap->id}/steps";
        $payload = ['step_key' => $result['steps'][0]['key'], 'status' => 'completed', 'expected_status' => 'pending'];
        $this->patchJson("/api/student/roadmaps/{$foreign->id}/steps/0", $payload)->assertNotFound();
        $this->patchJson("/api/student/roadmaps/{$archived->id}/steps/0", $payload)->assertNotFound();
        $this->patchJson($url.'/0', [...$payload, 'step_key' => str_repeat('0', 64)])->assertConflict();
        $this->patchJson($url.'/1', ['step_key' => $result['steps'][1]['key'], 'status' => 'completed',
            'expected_status' => 'in_progress'])->assertUnprocessable();
        $this->patchJson($url.'/0', $payload)->assertOk()
            ->assertJsonPath('data.percentage', 50)->assertJsonPath('data.steps.0.status', 'completed');
        $this->assertSame('preserved', $roadmap->refresh()->steps[0]['extra']);
        $this->patchJson($url.'/0', $payload)->assertConflict();
        LessonProgress::factory()->create(['enrollment_id' => $enrollment->id, 'lesson_id' => $lesson->id, 'completed_at' => now()]);
        $this->postJson("/api/student/courses/{$course->id}/complete")->assertOk();
        $this->getJson('/api/student/roadmaps')->assertOk()->assertJsonPath('data.0.percentage', 100)
            ->assertJsonPath('data.0.status', 'completed');
        $enrollment->update(['status' => 'revoked']);
        $this->getJson('/api/student/roadmaps')->assertOk()->assertJsonPath('data.0.steps.1.status', 'pending')
            ->assertJsonPath('data.0.percentage', 50);
    }

    public function test_readiness_uses_latest_assessed_placement_skill_evidence_and_keeps_missing_unknown(): void
    {
        $path = CareerPath::factory()->create();
        $a = Skill::factory()->create();
        $b = Skill::factory()->create();
        $path->skills()->attach([$a->id, $b->id]);
        $student = User::factory()->student()->create(['career_path_id' => $path->id]);
        $quiz = Quiz::factory()->create(['type' => 'placement', 'career_path_id' => $path->id]);
        Roadmap::factory()->create(['user_id' => $student->id, 'career_path_id' => $path->id, 'steps' => [
            ['title' => 'Done', 'status' => 'completed'], ['title' => 'Pending', 'status' => 'pending'],
        ]]);
        Sanctum::actingAs($student);
        $this->getJson('/api/student/progress')->assertOk()->assertJsonPath('data.score', null)
            ->assertJsonPath('data.roadmap_progress', 50)->assertJsonPath('data.assessed_skills', 0);
        $snapshot = [['_attempt' => ['type' => 'placement', 'version' => 1, 'career_path_id' => $path->id]]];
        $result = ['user_id' => $student->id, 'quiz_id' => $quiz->id, 'question_snapshot' => $snapshot];
        QuizAttempt::factory()->create([...$result, 'submitted_at' => now()->subDays(2), 'skill_scores' => [
            ['skill_id' => $a->id, 'evidence_status' => 'assessed', 'percentage' => 60],
        ]]);
        QuizAttempt::factory()->create([...$result, 'submitted_at' => now()->subDay(), 'skill_scores' => [
            ['skill_id' => $a->id, 'evidence_status' => 'assessed', 'percentage' => 80],
            ['skill_id' => $b->id, 'evidence_status' => 'unverified', 'percentage' => null],
        ]]);
        QuizAttempt::factory()->create([...$result, 'status' => 'submitted', 'score' => null, 'skill_scores' => [
            ['skill_id' => $b->id, 'evidence_status' => 'assessed', 'percentage' => 100],
        ]]);
        QuizAttempt::factory()->create([...$result, 'user_id' => User::factory()->create()->id, 'skill_scores' => [
            ['skill_id' => $b->id, 'evidence_status' => 'assessed', 'percentage' => 100],
        ]]);
        $this->getJson('/api/student/progress')->assertOk()->assertJsonPath('data.assessment_score', 80)
            ->assertJsonPath('data.score', 68.8)->assertJsonPath('data.coverage_percentage', 50)
            ->assertJsonPath('data.skills.1.percentage', null)->assertJsonPath('data.provisional', true)
            ->assertJsonPath('data.interview_score', null);
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.career_readiness_score', 68.8);
        AiSession::create([
    'user_id' => $student->id,
    'career_path_id' => $path->id,
    'type' => 'mock_interview',
    'status' => 'completed',
    'input' => [],
    'result' => [
        'evaluation' => [
            'final_score' => 90,
        ],
        
    ],
]);
// Another student's interview.
AiSession::create([
    'user_id' => User::factory()->create()->id,
    'career_path_id' => $path->id,
    'type' => 'mock_interview',
    'status' => 'completed',
    'input' => [],
    'result' => [
        'evaluation' => ['final_score' => 100],
    ],
]);

// Interview for another career path.
AiSession::create([
    'user_id' => $student->id,
    'career_path_id' => CareerPath::factory()->create()->id,
    'type' => 'mock_interview',
    'status' => 'completed',
    'input' => [],
    'result' => [
        'evaluation' => ['final_score' => 100],
    ],
]);

// Unfinished interview.
AiSession::create([
    'user_id' => $student->id,
    'career_path_id' => $path->id,
    'type' => 'mock_interview',
    'status' => 'in_progress',
    'input' => [],
    'result' => [],
]);
$this->getJson('/api/student/progress')
    ->assertOk()
    ->assertJsonPath('data.interview_score', 90)
    ->assertJsonPath('data.interview_status', 'completed')
    ->assertJsonPath('data.score', 73);

$this->getJson('/api/student/dashboard')
    ->assertOk()
    ->assertJsonPath('data.career_readiness_score', 73);
        $student->update(['career_path_id' => null]);
        Sanctum::actingAs($student->fresh());
        $this->getJson('/api/student/progress')->assertOk()->assertJsonPath('data.score', null);
    }
}

