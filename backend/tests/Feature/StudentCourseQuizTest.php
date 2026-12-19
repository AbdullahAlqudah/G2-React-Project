<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Question;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentCourseQuizTest extends TestCase
{
    use RefreshDatabase;

    public function createApplication(): Application
    {
        $app = parent::createApplication();
        if ($app['config']->get('database.default') !== 'sqlite'
            || $app['config']->get('database.connections.sqlite.database') !== ':memory:'
            || ! in_array($app['config']->get('database.connections.sqlite.url'), [null, ''], true)) {
            throw new \RuntimeException('StudentCourseQuizTest requires SQLite :memory: without a database URL.');
        }
        return $app;
    }

    private function fixture(bool $written = false): array
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->free()->create();
        $lesson = Lesson::factory()->create(['section_id' => Section::factory()->create(['course_id' => $course->id])->id]);
        $enrollment = Enrollment::factory()->create(['user_id' => $student->id, 'course_id' => $course->id]);
        $quiz = Quiz::factory()->create(['course_id' => $course->id, 'lesson_id' => $lesson->id, 'type' => 'course',
            'created_by' => $course->instructor_id, 'duration_minutes' => 5, 'passing_grade' => 60]);
        $mcq = Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by, 'marks' => 3,
            'options' => ['A', 'B'], 'correct_answer' => ['A'], 'explanation' => 'A is correct.']);
        $tf = Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by, 'marks' => 2,
            'type' => 'true_false', 'options' => [true, false], 'correct_answer' => [false], 'explanation' => 'The statement is false.']);
        $wr = $written ? Question::factory()->create(['quiz_id' => $quiz->id, 'created_by' => $quiz->created_by,
            'type' => 'written', 'marks' => 5, 'options' => null, 'correct_answer' => null, 'grading_criteria' => 'Give an example.']) : null;
        return [$student, $course, $lesson, $enrollment, $quiz, $mcq, $tf, $wr];
    }

    private function startUrl(Quiz $quiz): string { return "/api/student/quizzes/{$quiz->id}/start"; }

    private function endpoint(int $id): string { return "/api/student/quizzes/attempts/{$id}"; }

    public function test_list_start_save_grade_review_history_retake_and_dashboard(): void
    {
        [$student, $course, $lesson, $enrollment, $quiz, $mcq, $tf] = $this->fixture();
        $foreign = Course::factory()->published()->free()->create();
        Quiz::factory()->create(['course_id' => $foreign->id, 'type' => 'course']);
        Quiz::factory()->create(['course_id' => $course->id, 'type' => 'course', 'is_published' => false]);
        Sanctum::actingAs($student);
        $this->getJson('/api/student/quizzes')->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $quiz->id)->assertJsonPath('data.0.lesson_id', $lesson->id)
            ->assertJsonPath('data.0.questions_count', 2);
        $this->getJson('/api/student/quizzes?course_id='.$foreign->id)->assertForbidden();

        $result = $this->postJson($this->startUrl($quiz))->assertOk()->assertJsonPath('data.status', 'started')
            ->assertJsonPath('data.type', 'course')->assertJsonPath('data.total_marks', 5)
            ->assertJsonCount(2, 'data.questions')->assertJsonCount(0, 'data.review')
            ->assertJsonMissingPath('data.questions.0.correct_answer')
            ->assertJsonMissingPath('data.questions.0.explanation')
            ->assertJsonMissingPath('data.questions.0._attempt');
        $id = $result->json('data.id');
        $this->postJson($this->startUrl($quiz))->assertOk()->assertJsonPath('data.id', $id);
        $this->assertDatabaseCount('quiz_attempts', 1);
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $this->patchJson($url.'/answer', ['question_id' => $tf->id, 'answer' => true])->assertOk();
        $mcq->update(['correct_answer' => ['B'], 'marks' => 99, 'explanation' => 'New answer.']);
        $quiz->update(['is_published' => false, 'passing_grade' => 100]);
        $this->getJson($url)->assertOk()->assertJsonPath('data.passing_grade', 60);
        $this->postJson($url.'/submit')->assertOk()
            ->assertJsonPath('data.status', 'graded')->assertJsonPath('data.score', 3)
            ->assertJsonPath('data.percentage', 60)->assertJsonPath('data.passed', true)
            ->assertJsonPath('data.review.0.correct_answer', 'A')
            ->assertJsonPath('data.review.0.explanation', 'A is correct.')
            ->assertJsonPath('data.review.0.is_correct', true)
            ->assertJsonPath('data.review.1.correct_answer', false)
            ->assertJsonPath('data.review.1.student_answer', true)
            ->assertJsonPath('data.review.1.is_correct', false)
            ->assertJsonMissingPath('data.review.0.grading_criteria')
            ->assertJsonMissingPath('data.question_snapshot');
        $this->postJson($url.'/submit')->assertOk()->assertJsonPath('data.score', 3);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'B'])->assertConflict();
        $this->getJson('/api/student/quizzes/attempts?course_id='.$course->id)->assertOk()->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $id)->assertJsonMissingPath('data.0.review');
        $this->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('data.statistics.average_quiz_score', 60);
        $this->assertDatabaseHas('enrollments', ['id' => $enrollment->id, 'status' => 'active']);
        $quiz->update(['is_published' => true]);
        $second = $this->postJson($this->startUrl($quiz))->assertOk()->json('data.id');
        $this->assertNotSame($id, $second);
    }

    public function test_course_quiz_checks_entitlement_on_every_read_and_write(): void
    {
        [$student, $course, $lesson, $enrollment, $quiz, $mcq] = $this->fixture();
        $course->update(['price' => 25]);
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'pending']);
        $item = OrderItem::factory()->create(['order_id' => $order->id, 'course_id' => $course->id, 'price' => 25]);
        $enrollment->update(['order_item_id' => $item->id]);
        Sanctum::actingAs($student);
        $this->getJson('/api/student/quizzes')->assertOk()->assertJsonPath('meta.total', 0);
        $this->postJson($this->startUrl($quiz))->assertForbidden();
        $order->update(['status' => 'paid', 'paid_at' => now()]);
        $id = $this->postJson($this->startUrl($quiz))->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $order->update(['status' => 'refunded']);
        $this->getJson($url)->assertForbidden();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'B'])->assertForbidden();
        $this->postJson($url.'/submit')->assertForbidden();
        $this->getJson('/api/student/quizzes/attempts')->assertOk()->assertJsonPath('meta.total', 0);
        $order->update(['status' => 'paid']);
        $enrollment->update(['status' => 'revoked']);
        $this->postJson($url.'/submit')->assertForbidden();
        $this->assertSame(['question_id' => $mcq->id, 'answer' => 'A'], QuizAttempt::findOrFail($id)->answers[0]);
    }

    public function test_attempt_ownership_invalid_question_and_placement_routes_are_separate(): void
    {
        [$student, $course, $lesson, $enrollment, $quiz, $mcq, $tf] = $this->fixture();
        $this->postJson($this->startUrl($quiz))->assertUnauthorized();
        Sanctum::actingAs($student);
        $this->postJson('/api/student/placement/quizzes/'.$quiz->id.'/start')->assertNotFound();
        $id = $this->postJson($this->startUrl($quiz))->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => 999999, 'answer' => 'A'])->assertUnprocessable();
        $this->patchJson($url.'/answer', ['question_id' => $tf->id, 'answer' => 'false'])->assertUnprocessable();
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A', 'score' => 5])->assertUnprocessable();
        $this->getJson('/api/student/placement/attempts/'.$id)->assertNotFound();
        $other = User::factory()->student()->create();
        Enrollment::factory()->create(['user_id' => $other->id, 'course_id' => $course->id]);
        Sanctum::actingAs($other);
        $this->getJson($url)->assertNotFound();
        $this->postJson($url.'/submit')->assertNotFound();
        $this->postJson($this->startUrl($quiz))->assertOk()->assertJsonPath('data.status', 'started');
    }

    public function test_expired_attempt_auto_finalizes_saved_answers_and_fails_if_below_threshold(): void
    {
        [$student, $course, $lesson, $enrollment, $quiz, $mcq, $tf] = $this->fixture();
        Sanctum::actingAs($student);
        $id = $this->postJson($this->startUrl($quiz))->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $tf->id, 'answer' => false])->assertOk();
        $this->travel(6)->minutes();
        $this->getJson($url)->assertOk()->assertJsonPath('data.expired', true);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk()
            ->assertJsonPath('data.status', 'graded')->assertJsonPath('data.score', 2)
            ->assertJsonPath('data.percentage', 40)->assertJsonPath('data.passed', false)
            ->assertJsonPath('data.review.0.student_answer', null);
        $this->travelBack();
    }

    public function test_written_pending_does_not_disclose_keys_or_invent_grade(): void
    {
        [$student, $course, $lesson, $enrollment, $quiz, $mcq, $tf, $written] = $this->fixture(true);
        Sanctum::actingAs($student);
        $id = $this->postJson($this->startUrl($quiz))->assertOk()->json('data.id');
        $url = $this->endpoint($id);
        $this->patchJson($url.'/answer', ['question_id' => $mcq->id, 'answer' => 'A'])->assertOk();
        $this->patchJson($url.'/answer', ['question_id' => $written->id, 'answer' => 'A written answer.'])->assertOk();
        $this->postJson($url.'/submit')->assertOk()->assertJsonPath('data.status', 'submitted')
            ->assertJsonPath('data.score', null)->assertJsonPath('data.total_marks', 10)
            ->assertJsonPath('data.passed', null)->assertJsonCount(0, 'data.review');
    }
}
