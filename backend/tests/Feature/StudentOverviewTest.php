<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentOverviewTest extends TestCase
{
    use RefreshDatabase;

    // Laravel invokes this before RefreshDatabase. Refuse any non-disposable DB.
    public function createApplication(): Application
    {
        $app = parent::createApplication();
        if ($app['config']->get('database.default') !== 'sqlite'
            || $app['config']->get('database.connections.sqlite.database') !== ':memory:'
            || ! in_array($app['config']->get('database.connections.sqlite.url'), [null, ''], true)) {
            throw new \RuntimeException('StudentOverviewTest requires SQLite :memory: without a database URL.');
        }

        return $app;
    }

    private function course(string $title, array $attributes = []): Course
    {
        return Course::factory()->published()->free()->create(['title' => $title, ...$attributes]);
    }

    private function enroll(User $user, Course $course, array $attributes = []): Enrollment
    {
        return Enrollment::factory()->create([
            'user_id' => $user->id, 'course_id' => $course->id, ...$attributes,
        ]);
    }

    private function lesson(Course $course): Lesson
    {
        return Lesson::factory()->create(['section_id' => Section::factory()->create(['course_id' => $course->id])->id]);
    }

    public function test_anonymous_students_cannot_read_dashboard_or_courses(): void
    {
        $this->getJson('/api/student/dashboard')->assertUnauthorized();
        $this->getJson('/api/student/courses')->assertUnauthorized();
    }

    public function test_role_and_verification_are_required(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/student/dashboard')->assertForbidden();
        Sanctum::actingAs(User::factory()->student()->unverified()->create());
        $this->getJson('/api/student/courses')->assertForbidden();
        Sanctum::actingAs(User::factory()->student()->create(['status' => 'blocked']));
        $this->getJson('/api/student/dashboard')->assertForbidden();
    }

    public function test_dashboard_and_courses_are_scoped_to_eligible_enrollments(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $started = $this->course('React basics');
        $done = $this->course('Laravel essentials');
        $waiting = $this->course('Database basics');
        $lesson = $this->lesson($started);
        $this->lesson($started);
        $enrollment = $this->enroll($student, $started, ['last_lesson_id' => $lesson->id]);
        $enrollment->lessonProgress()->create(['lesson_id' => $lesson->id, 'completed_at' => now(), 'watched_seconds' => 60]);
        $doneLesson = $this->lesson($done);
        $doneEnrollment = $this->enroll($student, $done, ['status' => 'completed', 'completed_at' => now()]);
        $doneEnrollment->lessonProgress()->create(['lesson_id' => $doneLesson->id, 'completed_at' => now(), 'watched_seconds' => 120]);
        $this->enroll($student, $waiting);
        // A corrupt foreign-course progress row must not inflate completion or change status.
        $enrollment->lessonProgress()->create(['lesson_id' => $doneLesson->id, 'completed_at' => now(), 'watched_seconds' => 900]);
        $this->enroll($other, $this->course('Other student only'));
        $this->enroll($student, $this->course('Revoked'), ['status' => 'revoked']);
        $this->enroll($student, $this->course('Suspended', ['status' => 'suspended']));
        $quiz = Quiz::factory()->create(['course_id' => $started->id]);
        QuizAttempt::factory()->create(['user_id' => $student->id, 'quiz_id' => $quiz->id, 'score' => 8, 'total_marks' => 10]);
        QuizAttempt::factory()->create(['user_id' => $student->id, 'quiz_id' => $quiz->id, 'score' => 1, 'total_marks' => 2]);
        QuizAttempt::factory()->create(['user_id' => $other->id, 'quiz_id' => $quiz->id, 'score' => 0, 'total_marks' => 100]);
        Sanctum::actingAs($student);

        $this->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('data.statistics.enrolled_courses', 3)
            ->assertJsonPath('data.statistics.in_progress_courses', 1)
            ->assertJsonPath('data.statistics.completed_courses', 1)
            ->assertJsonPath('data.statistics.not_started_courses', 1)
            ->assertJsonPath('data.statistics.completed_lessons', 2)
            ->assertJsonPath('data.statistics.watched_seconds', 180)
            ->assertJsonPath('data.statistics.average_quiz_score', 65)
            ->assertJsonPath('data.statistics.graded_quizzes', 2)
            ->assertJsonPath('data.chart.6.completed_lessons', 2)
            ->assertJsonPath('data.continue_learning.0.progress_percentage', 50)
            ->assertJsonMissingPath('data.recent_quiz_results.0.question_snapshot')
            ->assertJsonCount(2, 'data.recent_quiz_results')
            ->assertJsonPath('data.career_readiness_score', null);

        $this->getJson('/api/student/courses?search=React&status=in_progress')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.course_id', $started->id)
            ->assertJsonPath('data.0.lessons_completed', 1)
            ->assertJsonPath('data.0.progress_percentage', 50);
        $this->getJson('/api/student/courses?status=completed')->assertOk()->assertJsonPath('data.0.course_id', $done->id);
        $this->getJson('/api/student/courses?status=not_started')->assertOk()->assertJsonPath('data.0.course_id', $waiting->id);
        $this->getJson('/api/student/courses?per_page=1&page=2')->assertOk()->assertJsonPath('meta.total', 3)->assertJsonCount(1, 'data');
        $this->getJson('/api/student/courses?status=anything')->assertUnprocessable();
    }

    public function test_unconfirmed_or_refunded_paid_enrollments_are_not_visible(): void
    {
        $student = User::factory()->student()->create();
        $course = $this->course('Paid React', ['price' => 25]);
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'pending', 'total' => 25]);
        $item = OrderItem::factory()->create(['order_id' => $order->id, 'course_id' => $course->id, 'price' => 25]);
        $this->enroll($student, $course, ['order_item_id' => $item->id]);
        Sanctum::actingAs($student);
        $this->getJson('/api/student/courses')->assertOk()->assertJsonCount(0, 'data');
        $order->update(['status' => 'paid', 'paid_at' => now()]);
        $this->getJson('/api/student/courses')->assertOk()->assertJsonCount(1, 'data');
        $order->update(['status' => 'refunded']);
        $this->getJson('/api/student/courses')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_empty_dashboard_returns_null_average_and_zero_counts(): void
    {
        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('data.statistics.enrolled_courses', 0)
            ->assertJsonPath('data.statistics.average_quiz_score', null)
            ->assertJsonCount(7, 'data.chart')
            ->assertJsonCount(0, 'data.continue_learning');
    }
}
