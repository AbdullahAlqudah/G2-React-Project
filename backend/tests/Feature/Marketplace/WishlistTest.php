<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\SavedCourse;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WishlistTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/wishlist';

    public function test_guests_cannot_read_or_modify_wishlist(): void
    {
        $course = Course::factory()->published()->create();
        $this->getJson(self::URL)->assertUnauthorized();
        $this->postJson(self::URL, ['course_id' => $course->id])->assertUnauthorized();
        $this->deleteJson(self::URL.'/'.$course->id)->assertUnauthorized();
    }

    public function test_only_active_verified_students_can_manage_wishlist(): void
    {
        $course = Course::factory()->published()->create();
        foreach ([
            User::factory()->admin()->create(),
            User::factory()->approvedInstructor()->create(),
            User::factory()->student()->state(['status' => 'blocked'])->create(),
            User::factory()->student()->unverified()->create(),
        ] as $user) {
            Sanctum::actingAs($user);
            $this->getJson(self::URL)->assertForbidden();
            $this->postJson(self::URL, ['course_id' => $course->id])->assertForbidden();
            $this->deleteJson(self::URL.'/'.$course->id)->assertForbidden();
        }
    }

    public function test_student_can_add_list_and_remove_without_duplicates(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->create();
        Sanctum::actingAs($student);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data', []);
        $this->postJson(self::URL, ['course_id' => $course->id])->assertCreated()->assertJsonPath('data.course_id', $course->id);
        $this->postJson(self::URL, ['course_id' => $course->id])->assertOk();
        $this->assertDatabaseCount('saved_courses', 1);
        $this->getJson(self::URL)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.course.id', $course->id)
            ->assertJsonMissingPath('data.0.user_id')->assertJsonMissingPath('data.0.course.instructor.email');
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->assertDatabaseCount('saved_courses', 0);
    }

    public function test_other_users_and_cart_items_are_not_affected(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course = Course::factory()->published()->create();
        $cart = SavedCourse::factory()->for($student)->for($course)->create(['type' => 'cart']);
        $otherWish = SavedCourse::factory()->for($other)->for($course)->create(['type' => 'wishlist']);
        Sanctum::actingAs($student);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data', []);
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->assertDatabaseHas('saved_courses', ['id' => $otherWish->id]);
        $this->assertDatabaseHas('saved_courses', ['id' => $cart->id]);
        $this->postJson(self::URL, ['course_id' => $course->id])->assertCreated();
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->assertDatabaseCount('saved_courses', 2);
    }

    public function test_validation_and_course_visibility(): void
    {
        Sanctum::actingAs(User::factory()->student()->create());
        $this->postJson(self::URL, [])->assertUnprocessable()->assertJsonValidationErrors('course_id');
        $this->postJson(self::URL, ['course_id' => 0])->assertUnprocessable();
        $this->postJson(self::URL, ['course_id' => 1, 'user_id' => 999, 'type' => 'cart'])
            ->assertUnprocessable()->assertJsonValidationErrors(['user_id', 'type']);
        foreach ([
            Course::factory()->draft()->create(),
            Course::factory()->create(['status' => 'suspended']),
            Course::factory()->published()->create(['deleted_at' => now()]),
            Course::factory()->published()->for(User::factory()->pendingInstructor(), 'instructor')->create(),
        ] as $course) {
            $this->postJson(self::URL, ['course_id' => $course->id])->assertNotFound();
        }
        $this->postJson(self::URL, ['course_id' => 999999])->assertNotFound();
        $this->assertDatabaseCount('saved_courses', 0);
    }

    public function test_unavailable_saved_courses_are_redacted_but_removable(): void
    {
        $student = User::factory()->student()->create();
        $course = Course::factory()->published()->create(['title' => 'Private suspended course']);
        SavedCourse::factory()->for($student)->for($course)->create(['type' => 'wishlist']);
        $course->update(['status' => 'suspended']);
        Sanctum::actingAs($student);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.0.course_id', $course->id)
            ->assertJsonPath('data.0.course', null)->assertDontSee('Private suspended course');
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->assertDatabaseCount('saved_courses', 0);
    }
}
