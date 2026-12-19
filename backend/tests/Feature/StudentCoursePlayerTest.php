<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentCoursePlayerTest extends TestCase
{
    use RefreshDatabase;

    public function createApplication(): Application
    {
        $app = parent::createApplication();
        if ($app['config']->get('database.default') !== 'sqlite'
            || $app['config']->get('database.connections.sqlite.database') !== ':memory:'
            || ! in_array($app['config']->get('database.connections.sqlite.url'), [null, ''], true)) {
            throw new \RuntimeException('StudentCoursePlayerTest requires SQLite :memory: without a database URL.');
        }
        return $app;
    }

    private function setupCourse(): array
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->free()->create();
        $section = Section::factory()->create(['course_id' => $course->id]);
        $first = Lesson::factory()->create(['section_id' => $section->id, 'position' => 1,
            'video_path' => 'instructor/lessons/test-video.mp4', 'duration_seconds' => 120]);
        $second = Lesson::factory()->create(['section_id' => $section->id, 'position' => 2, 'video_path' => null]);
        $enrollment = Enrollment::factory()->create(['user_id' => $student->id, 'course_id' => $course->id]);
        return [$student, $course, $first, $second, $enrollment];
    }

    private function endpoint(Course $course, Lesson $lesson): string
    {
        return "/api/student/courses/{$course->id}/lessons/{$lesson->id}/progress";
    }

    public function test_visit_watch_complete_and_resume_are_persisted_and_dashboard_updates(): void
    {
        [$student, $course, $first, $second, $enrollment] = $this->setupCourse();
        Sanctum::actingAs($student);
        $summary = "/api/student/courses/{$course->id}/progress";
        $this->getJson($summary)->assertOk()->assertJsonPath('data.progress_percentage', 0)
            ->assertJsonPath('data.last_lesson_id', null)->assertJsonCount(0, 'data.lessons');
        $url = $this->endpoint($course, $first);
        $this->patchJson($url, ['action' => 'visit'])->assertOk()
            ->assertJsonPath('data.last_lesson_id', $first->id);
        $this->patchJson($url, ['action' => 'watch', 'watched_seconds' => 40])->assertOk()
            ->assertJsonPath('data.lessons.0.watched_seconds', 40);
        $this->patchJson($url, ['action' => 'watch', 'watched_seconds' => 20])->assertOk()
            ->assertJsonPath('data.lessons.0.watched_seconds', 40);
        $this->patchJson($url, ['action' => 'watch', 'watched_seconds' => 999])->assertOk()
            ->assertJsonPath('data.lessons.0.watched_seconds', 120);
        $doneAt = $this->patchJson($url, ['action' => 'complete'])->assertOk()
            ->assertJsonPath('data.progress_percentage', 50)
            ->json('data.lessons.0.completed_at');
        $this->assertNotNull($doneAt);
        $this->patchJson($url, ['action' => 'complete'])->assertOk()
            ->assertJsonPath('data.lessons.0.completed_at', $doneAt);
        $this->patchJson($this->endpoint($course, $second), ['action' => 'visit'])->assertOk()
            ->assertJsonPath('data.last_lesson_id', $second->id);
        $this->patchJson($url, ['action' => 'watch', 'watched_seconds' => 120])->assertOk()
            ->assertJsonPath('data.last_lesson_id', $second->id);
        $this->patchJson($this->endpoint($course, $second), ['action' => 'complete'])->assertOk()
            ->assertJsonPath('data.progress_percentage', 100)
            ->assertJsonPath('data.enrollment_status', 'active'); // Not yet a certificate/completion decision.
        $this->getJson($summary)->assertOk()->assertJsonPath('data.last_lesson_id', $second->id)
            ->assertJsonCount(2, 'data.lessons');
        $this->getJson('/api/student/dashboard')->assertOk()
            ->assertJsonPath('data.statistics.completed_lessons', 2)
            ->assertJsonPath('data.statistics.watched_seconds', 120);
        $this->assertDatabaseCount('lesson_progress', 2);
        $this->assertDatabaseHas('enrollments', ['id' => $enrollment->id, 'last_lesson_id' => $second->id, 'status' => 'active']);
    }

    public function test_student_without_entitlement_cannot_read_or_write(): void
    {
        [$student, $course, $first] = $this->setupCourse();
        $url = $this->endpoint($course, $first);
        $this->patchJson($url, ['action' => 'complete'])->assertUnauthorized();
        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson("/api/student/courses/{$course->id}/progress")->assertForbidden();
        $this->patchJson($url, ['action' => 'complete'])->assertForbidden();
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->patchJson($url, ['action' => 'visit'])->assertForbidden();
        $this->assertDatabaseCount('lesson_progress', 0);
    }

    public function test_cross_course_lesson_and_invalid_input_rejected(): void
    {
        [$student, $course, $first] = $this->setupCourse();
        $foreign = Lesson::factory()->create();
        Sanctum::actingAs($student);
        $this->patchJson($this->endpoint($course, $foreign), ['action' => 'complete'])->assertNotFound();
        $url = $this->endpoint($course, $first);
        $this->patchJson($url, ['action' => 'watch'])->assertUnprocessable();
        $this->patchJson($url, ['action' => 'watch', 'watched_seconds' => -1])->assertUnprocessable();
        $this->patchJson($url, ['action' => 'unknown'])->assertUnprocessable();
        $this->patchJson($url, ['action' => 'visit', 'user_id' => 999])->assertUnprocessable();
        $this->patchJson($url, ['action' => 'complete', 'enrollment_id' => 999])->assertUnprocessable();
        $this->assertDatabaseCount('lesson_progress', 0);
    }

    public function test_payment_status_and_revocation_are_checked_on_every_write(): void
    {
        [$student, $course, $first, $second, $enrollment] = $this->setupCourse();
        $order = Order::factory()->create(['user_id' => $student->id, 'status' => 'pending']);
        $item = OrderItem::factory()->create(['order_id' => $order->id, 'course_id' => $course->id, 'price' => 25]);
        $course->update(['price' => 25]);
        $enrollment->update(['order_item_id' => $item->id]);
        Sanctum::actingAs($student);
        $url = $this->endpoint($course, $first);
        $this->patchJson($url, ['action' => 'visit'])->assertForbidden();
        $order->update(['status' => 'paid', 'paid_at' => now()]);
        $this->patchJson($url, ['action' => 'visit'])->assertOk();
        $order->update(['status' => 'refunded']);
        $this->patchJson($this->endpoint($course, $second), ['action' => 'complete'])->assertForbidden();
        $order->update(['status' => 'paid']);
        $enrollment->update(['status' => 'revoked']);
        $this->getJson("/api/student/courses/{$course->id}/progress")->assertForbidden();
        $this->patchJson($url, ['action' => 'complete'])->assertForbidden();
        $this->assertDatabaseCount('lesson_progress', 1);
    }

    public function test_suspended_course_is_inaccessible_and_unpublished_retains_existing_entitlement(): void
    {
        [$student, $course, $first] = $this->setupCourse();
        Sanctum::actingAs($student);
        $course->update(['status' => 'draft']);
        $this->patchJson($this->endpoint($course, $first), ['action' => 'visit'])->assertOk();
        $course->update(['status' => 'suspended']);
        $this->patchJson($this->endpoint($course, $first), ['action' => 'complete'])->assertForbidden();
    }
}
