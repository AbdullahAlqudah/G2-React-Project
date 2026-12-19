<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Order;
use App\Models\SavedCourse;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FreeEnrollmentTest extends TestCase
{
    use RefreshDatabase;

    private function url(Course $course): string
    {
        return '/api/marketplace/courses/'.$course->id.'/enrollment';
    }

    public function test_only_verified_active_students_can_read_or_enroll(): void
    {
        $course = Course::factory()->published()->free()->create();
        $this->getJson($this->url($course))->assertUnauthorized();
        $this->postJson($this->url($course))->assertUnauthorized();
        foreach ([User::factory()->admin()->create(), User::factory()->approvedInstructor()->create(),
            User::factory()->student()->state(['status' => 'blocked'])->create(), User::factory()->student()->unverified()->create()] as $user) {
            Sanctum::actingAs($user);
            $this->getJson($this->url($course))->assertForbidden();
            $this->postJson($this->url($course))->assertForbidden();
        }
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_free_enrollment_is_immediate_idempotent_and_owner_scoped(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course = Course::factory()->published()->free()->create();
        SavedCourse::factory()->for($student)->for($course)->create(['type' => 'cart']);
        SavedCourse::factory()->for($student)->for($course)->create(['type' => 'wishlist']);
        SavedCourse::factory()->for($other)->for($course)->create(['type' => 'cart']);
        Sanctum::actingAs($student);
        $this->getJson($this->url($course))->assertOk()->assertExactJson(['data' => null]);
        $id = $this->postJson($this->url($course))->assertCreated()->assertJsonPath('data.course_id', $course->id)->assertJsonPath('data.status', 'active')->assertJsonPath('data.can_learn', true)->json('data.id');
        $this->postJson($this->url($course))->assertOk()->assertJsonPath('data.id', $id);
        $this->getJson($this->url($course))->assertOk()->assertExactJson(['data' => ['id' => $id, 'course_id' => $course->id, 'status' => 'active', 'can_learn' => true]]);
        $this->assertDatabaseHas('enrollments', ['id' => $id, 'user_id' => $student->id, 'order_item_id' => null, 'status' => 'active']);
        $this->assertDatabaseCount('enrollments', 1);
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_items', 0);
        $this->assertDatabaseMissing('saved_courses', ['user_id' => $student->id, 'type' => 'cart']);
        $this->assertDatabaseHas('saved_courses', ['user_id' => $student->id, 'type' => 'wishlist']);
        $this->assertDatabaseHas('saved_courses', ['user_id' => $other->id, 'type' => 'cart']);
        $this->getJson('/api/student/courses/'.$course->id.'/progress')->assertOk();
        Sanctum::actingAs($other);
        $this->getJson('/api/student/courses/'.$course->id.'/progress')->assertForbidden();
        $this->getJson($this->url($course))->assertOk()->assertExactJson(['data' => null]);
    }

    public function test_paid_and_tampered_requests_cannot_unlock_courses(): void
    {
        Sanctum::actingAs(User::factory()->student()->create());
        $course = Course::factory()->published()->paid()->create();
        $this->postJson($this->url($course))->assertConflict();
        $this->postJson($this->url($course), ['price' => 0, 'user_id' => 99, 'status' => 'active', 'order_item_id' => 1])
            ->assertUnprocessable()->assertJsonValidationErrors(['price', 'user_id', 'status', 'order_item_id']);
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_unpublished_deleted_and_unapproved_courses_are_unavailable(): void
    {
        Sanctum::actingAs(User::factory()->student()->create());
        foreach ([Course::factory()->draft()->free()->create(), Course::factory()->published()->free()->create(['deleted_at' => now()]),
            Course::factory()->published()->free()->for(User::factory()->pendingInstructor(), 'instructor')->create()] as $course) {
            $this->getJson($this->url($course))->assertNotFound();
            $this->postJson($this->url($course))->assertNotFound();
        }
        $this->postJson('/api/marketplace/courses/999999/enrollment')->assertNotFound();
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_revoked_and_completed_statuses_are_never_overwritten(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $revoked = Course::factory()->published()->free()->create();
        $complete = Course::factory()->published()->free()->create();
        Enrollment::factory()->for($user)->for($revoked)->create(['status' => 'revoked']);
        Enrollment::factory()->for($user)->for($complete)->create(['status' => 'completed', 'completed_at' => now()]);
        $this->postJson($this->url($revoked))->assertConflict();
        $this->getJson($this->url($revoked))->assertOk()->assertJsonPath('data.status', 'revoked')->assertJsonPath('data.can_learn', false);
        $this->postJson($this->url($complete))->assertOk()->assertJsonPath('data.status', 'completed')->assertJsonPath('data.can_learn', true);
        $this->assertDatabaseCount('enrollments', 2);
    }

    public function test_price_change_cannot_bypass_pending_paid_checkout(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $course = Course::factory()->published()->free()->create();
        $order = Order::factory()->for($user)->create(['status' => 'pending']);
        $order->items()->create(['course_id' => $course->id, 'price' => '10.00']);
        $this->postJson($this->url($course))->assertConflict();
        $this->assertDatabaseCount('enrollments', 0);
        $order->update(['status' => 'cancelled']);
        $this->postJson($this->url($course))->assertCreated();
    }
}
