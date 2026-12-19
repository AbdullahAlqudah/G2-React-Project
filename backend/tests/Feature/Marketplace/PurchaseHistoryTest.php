<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PurchaseHistoryTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/orders';

    public function test_guest_and_ineligible_users_cannot_read_history(): void
    {
        $order = Order::factory()->create();
        $this->getJson(self::URL)->assertUnauthorized();
        $this->getJson(self::URL.'/'.$order->id)->assertUnauthorized();
        foreach ([User::factory()->admin()->create(), User::factory()->approvedInstructor()->create(),
            User::factory()->student()->unverified()->create(), User::factory()->student()->state(['status' => 'blocked'])->create()] as $user) {
            Sanctum::actingAs($user);
            $this->getJson(self::URL)->assertForbidden();
            $this->getJson(self::URL.'/'.$order->id)->assertForbidden();
        }
    }

    public function test_owner_history_uses_original_prices_and_never_exposes_stripe_ids(): void
    {
        $student = User::factory()->student()->create();
        $other = Order::factory()->create();
        $course = Course::factory()->published()->create(['price' => '40.00']);
        $order = Order::factory()->for($student)->create(['status' => 'paid', 'total' => '10.25', 'stripe_session_id' => 'cs_test_private', 'stripe_payment_intent_id' => 'pi_private', 'paid_at' => now()]);
        $order->items()->create(['course_id' => $course->id, 'price' => '10.25']);
        Sanctum::actingAs($student);
        $this->getJson(self::URL)->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.total', '10.25')
            ->assertJsonPath('data.0.items.0.price', '10.25')->assertJsonPath('data.0.items.0.course.title', $course->title)
            ->assertJsonPath('data.0.source', 'stripe_test')->assertDontSee('cs_test_private')->assertDontSee('pi_private')
            ->assertJsonMissingPath('data.0.user_id')->assertJsonMissingPath('data.0.stripe_session_id');
        $this->getJson(self::URL.'/'.$order->id)->assertOk()->assertJsonPath('data.id', $order->id);
        $this->getJson(self::URL.'/'.$other->id)->assertNotFound();
        $this->getJson(self::URL.'/999999')->assertNotFound();
    }

    public function test_nonpublic_course_titles_are_redacted_and_items_preserved(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $order = Order::factory()->for($user)->create();
        foreach ([Course::factory()->draft()->create(), Course::factory()->published()->create(['deleted_at' => now()]),
            Course::factory()->published()->for(User::factory()->pendingInstructor(), 'instructor')->create()] as $course) {
            $order->items()->create(['course_id' => $course->id, 'price' => '20.00']);
        }
        $this->getJson(self::URL.'/'.$order->id)->assertOk()->assertJsonCount(3, 'data.items')
            ->assertJsonPath('data.items.0.course', null)->assertJsonPath('data.items.1.course', null)
            ->assertJsonPath('data.items.2.course', null)->assertJsonPath('data.items.0.price', '20.00');
    }

    public function test_filters_and_stable_pagination_include_all_statuses(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $time = now();
        foreach (['pending', 'paid', 'failed', 'cancelled', 'refunded'] as $status) {
            $last = Order::factory()->for($user)->create(['status' => $status, 'created_at' => $time]);
        }
        $this->getJson(self::URL.'?per_page=2')->assertOk()->assertJsonPath('meta.total', 5)
            ->assertJsonPath('meta.last_page', 3)->assertJsonPath('data.0.id', $last->id)->assertJsonCount(2, 'data');
        $this->getJson(self::URL.'?status=paid')->assertOk()->assertJsonPath('meta.total', 1)->assertJsonPath('data.0.status', 'paid');
        $this->getJson(self::URL.'?page=3&per_page=2')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_empty_history_and_invalid_filters(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        Enrollment::factory()->for($user)->create();
        $this->getJson(self::URL)->assertOk()->assertJsonPath('data', [])->assertJsonPath('meta.total', 0);
        $this->getJson(self::URL.'?status=unknown&page=0&per_page=100&user_id=2')->assertUnprocessable()
            ->assertJsonValidationErrors(['status', 'page', 'per_page', 'user_id']);
    }

    public function test_seed_data_is_identified_as_simulated_not_stripe_test(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $order = Order::factory()->for($user)->create(['status' => 'paid', 'stripe_session_id' => 'dev_fixture_123']);
        $this->getJson(self::URL.'/'.$order->id)->assertOk()->assertJsonPath('data.source', 'development_fixture')->assertDontSee('dev_fixture_123');
    }
}
