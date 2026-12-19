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

class CartTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/cart';

    public function test_guests_and_ineligible_users_cannot_manage_cart(): void
    {
        $course = Course::factory()->published()->create();
        $this->getJson(self::URL)->assertUnauthorized();
        $this->postJson(self::URL, ['course_id' => $course->id])->assertUnauthorized();
        $this->postJson(self::URL.'/move-from-wishlist', ['course_id' => $course->id])->assertUnauthorized();
        $this->deleteJson(self::URL.'/'.$course->id)->assertUnauthorized();
        $this->deleteJson(self::URL)->assertUnauthorized();
        foreach ([
            User::factory()->admin()->create(),
            User::factory()->approvedInstructor()->create(),
            User::factory()->student()->state(['status' => 'blocked'])->create(),
            User::factory()->student()->unverified()->create(),
        ] as $user) {
            Sanctum::actingAs($user);
            $this->getJson(self::URL)->assertForbidden();
            $this->postJson(self::URL, ['course_id' => $course->id])->assertForbidden();
            $this->postJson(self::URL.'/move-from-wishlist', ['course_id' => $course->id])->assertForbidden();
            $this->deleteJson(self::URL.'/'.$course->id)->assertForbidden();
            $this->deleteJson(self::URL)->assertForbidden();
        }
    }

    public function test_cart_uses_server_prices_and_exact_decimal_total_and_is_idempotent(): void
    {
        Sanctum::actingAs(User::factory()->student()->create());
        $a = Course::factory()->published()->create(['price' => '0.10']);
        $b = Course::factory()->published()->create(['price' => '0.20']);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.total', '0.00')->assertJsonPath('data.ready_for_checkout', false);
        $this->postJson(self::URL, ['course_id' => $a->id])->assertCreated()->assertJsonPath('data.total', '0.10');
        $this->postJson(self::URL, ['course_id' => $a->id])->assertOk()->assertJsonCount(1, 'data.items');
        $this->postJson(self::URL, ['course_id' => $b->id])->assertCreated()->assertJsonPath('data.total', '0.30')
            ->assertJsonPath('data.currency', 'USD')->assertJsonPath('data.ready_for_checkout', true);
        $this->assertDatabaseCount('saved_courses', 2);
        $a->update(['price' => '0.15']);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.total', '0.35');
        $this->deleteJson(self::URL.'/'.$a->id)->assertNoContent();
        $this->deleteJson(self::URL.'/'.$a->id)->assertNoContent();
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.total', '0.20');
    }

    public function test_cart_cannot_modify_other_users_or_wishlist(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course = Course::factory()->published()->create(['price' => 10]);
        $wish = SavedCourse::factory()->for($student)->for($course)->create(['type' => 'wishlist']);
        $otherCart = SavedCourse::factory()->for($other)->for($course)->create(['type' => 'cart']);
        Sanctum::actingAs($student);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.items', []);
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->postJson(self::URL, ['course_id' => $course->id])->assertCreated();
        $this->deleteJson(self::URL.'/'.$course->id)->assertNoContent();
        $this->assertDatabaseHas('saved_courses', ['id' => $wish->id]);
        $this->assertDatabaseHas('saved_courses', ['id' => $otherCart->id]);
        $this->assertDatabaseCount('saved_courses', 2);
    }

    public function test_add_rejects_free_enrolled_nonpublic_and_tampered_prices(): void
    {
        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);
        $free = Course::factory()->published()->free()->create();
        $paid = Course::factory()->published()->create(['price' => 10]);
        Enrollment::factory()->for($student)->for($paid)->create(['status' => 'completed']);
        $this->postJson(self::URL, ['course_id' => $free->id])->assertConflict();
        $this->postJson(self::URL, ['course_id' => $paid->id])->assertConflict();
        foreach ([
            Course::factory()->draft()->create(),
            Course::factory()->published()->create(['deleted_at' => now()]),
            Course::factory()->published()->for(User::factory()->pendingInstructor(), 'instructor')->create(),
        ] as $course) {
            $this->postJson(self::URL, ['course_id' => $course->id])->assertNotFound();
        }
        $this->postJson(self::URL, ['course_id' => 999999])->assertNotFound();
        $this->postJson(self::URL, ['course_id' => 1, 'price' => 0.01, 'total' => 0, 'user_id' => 9, 'type' => 'wishlist', 'currency' => 'EUR'])
            ->assertUnprocessable()->assertJsonValidationErrors(['price', 'total', 'user_id', 'type', 'currency']);
        $this->postJson(self::URL, ['course_id' => 0])->assertUnprocessable();
        $this->assertDatabaseCount('saved_courses', 0);
    }

    public function test_move_is_atomic_and_preserves_wishlist_when_ineligible(): void
    {
        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);
        $paid = Course::factory()->published()->create(['price' => 10]);
        $free = Course::factory()->published()->free()->create();
        $wish = SavedCourse::factory()->for($student)->for($paid)->create(['type' => 'wishlist']);
        $freeWish = SavedCourse::factory()->for($student)->for($free)->create(['type' => 'wishlist']);
        $this->postJson(self::URL.'/move-from-wishlist', ['course_id' => $paid->id])->assertCreated()->assertJsonPath('data.total', '10.00');
        $this->assertDatabaseMissing('saved_courses', ['id' => $wish->id]);
        $this->assertDatabaseHas('saved_courses', ['user_id' => $student->id, 'course_id' => $paid->id, 'type' => 'cart']);
        $this->postJson(self::URL.'/move-from-wishlist', ['course_id' => $free->id])->assertConflict();
        $this->assertDatabaseHas('saved_courses', ['id' => $freeWish->id]);
        $this->postJson(self::URL.'/move-from-wishlist', ['course_id' => $paid->id])->assertNotFound();
        SavedCourse::factory()->for($student)->for($paid)->create(['type' => 'wishlist']);
        $this->postJson(self::URL.'/move-from-wishlist', ['course_id' => $paid->id])->assertOk()->assertJsonCount(1, 'data.items');
        $this->assertDatabaseMissing('saved_courses', ['user_id' => $student->id, 'course_id' => $paid->id, 'type' => 'wishlist']);
    }

    public function test_changed_courses_keep_removable_rows_but_are_excluded_from_total(): void
    {
        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);
        $a = Course::factory()->published()->create(['title' => 'Private title', 'price' => 10]);
        $b = Course::factory()->published()->create(['price' => 20]);
        $c = Course::factory()->published()->create(['price' => 30]);
        foreach ([$a, $b, $c] as $course) {
            SavedCourse::factory()->for($student)->for($course)->create(['type' => 'cart']);
        }
        $a->update(['status' => 'suspended']);
        $b->update(['price' => 0]);
        Enrollment::factory()->for($student)->for($c)->create(['status' => 'active']);
        $response = $this->getJson(self::URL)->assertOk()->assertJsonCount(3, 'data.items')
            ->assertJsonPath('data.total', '0.00')->assertJsonPath('data.ready_for_checkout', false)->assertDontSee('Private title');
        $items = collect($response->json('data.items'))->keyBy('course_id');
        $this->assertSame('unavailable', $items[$a->id]['status']);
        $this->assertNull($items[$a->id]['course']);
        $this->assertSame('free', $items[$b->id]['status']);
        $this->assertSame('enrolled', $items[$c->id]['status']);
    }

    public function test_clear_is_idempotent_and_leaves_other_users_wishlist_and_orders_untouched(): void
    {
        $student = User::factory()->student()->create();
        $other = User::factory()->student()->create();
        $course = Course::factory()->published()->create(['price' => 10]);
        SavedCourse::factory()->for($student)->for($course)->create(['type' => 'cart']);
        $wish = SavedCourse::factory()->for($student)->for($course)->create(['type' => 'wishlist']);
        $otherCart = SavedCourse::factory()->for($other)->for($course)->create(['type' => 'cart']);
        $order = Order::factory()->for($student)->create(['status' => 'pending']);
        Sanctum::actingAs($student);
        $this->deleteJson(self::URL)->assertNoContent();
        $this->deleteJson(self::URL)->assertNoContent();
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data.items', [])
            ->assertJsonPath('data.total', '0.00')->assertJsonPath('data.ready_for_checkout', false);
        $this->assertDatabaseHas('saved_courses', ['id' => $wish->id]);
        $this->assertDatabaseHas('saved_courses', ['id' => $otherCart->id]);
        $this->assertDatabaseCount('saved_courses', 2);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'pending']);
    }
}
