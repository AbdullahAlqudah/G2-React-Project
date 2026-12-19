<?php

namespace Tests\Feature\Marketplace;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Order;
use App\Models\SavedCourse;
use App\Models\User;
use App\Services\Payment\CheckoutService;
use App\Services\Payment\StripeGateway;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Stripe\Checkout\Session;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private const URL = '/api/marketplace/checkout';

    private const WEBHOOK = '/api/marketplace/stripe/webhook';

    private const SECRET = 'whsec_local_test_only';

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.stripe.secret' => 'sk_test_local_test_only', 'services.stripe.webhook_secret' => self::SECRET]);
    }

    private function cartUser(): User
    {
        $user = User::factory()->student()->create();
        $course = Course::factory()->published()->create(['price' => '10.25']);
        SavedCourse::factory()->for($user)->for($course)->create(['type' => 'cart']);

        return $user;
    }

    private function stripeSession(Order $order, array $overrides = []): array
    {
        return array_replace([
            'id' => 'cs_test_example_' . $order->id,
            'object' => 'checkout.session',
            'livemode' => false,
            'mode' => 'payment',
            'status' => 'open',
            'payment_status' => 'unpaid',
            'payment_intent' => null,
            'currency' => 'usd',
            'amount_total' => 1025,
            'client_reference_id' => (string) $order->id,
            'metadata' => ['integration' => 'careerpath', 'order_id' => (string) $order->id, 'user_id' => (string) $order->user_id, 'order_ref' => app(CheckoutService::class)->reference($order)],
            'url' => 'https://checkout.stripe.com/c/pay/cs_test_example',
        ], $overrides);
    }

    private function signed(Order $order, array $overrides = [], string $type = 'checkout.session.completed', string $secret = self::SECRET)
    {
        $object = $this->stripeSession($order, array_replace(['status' => 'complete', 'payment_status' => 'paid', 'payment_intent' => 'pi_test_' . $order->id], $overrides));
        $body = json_encode(['id' => 'evt_test_' . $order->id, 'object' => 'event', 'type' => $type, 'livemode' => false, 'data' => ['object' => $object]]);
        $time = time();
        $signature = 't=' . $time . ',v1=' . hash_hmac('sha256', $time . '.' . $body, $secret);

        return $this->call('POST', self::WEBHOOK, [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $signature], $body);
    }

    private function mockCheckout(): void
    {
        $gateway = Mockery::mock(StripeGateway::class);
        $gateway->shouldReceive('ensureConfigured')->andReturnNull();
        $gateway->shouldReceive('create')->once()->andReturnUsing(function ($params, $key) {
            $order = Order::findOrFail($params['metadata']['order_id']);
            $this->assertSame(1025, $params['line_items'][0]['price_data']['unit_amount']);
            $this->assertSame(['card'], $params['allowed_payment_method_types']);
            $this->assertArrayNotHasKey('payment_method_types', $params);
            $this->assertSame('usd', $params['line_items'][0]['price_data']['currency']);
            $this->assertStringStartsWith('careerpath-order-', $key);

            return Session::constructFrom($this->stripeSession($order));
        });
        $gateway->shouldReceive('retrieve')->zeroOrMoreTimes()->andReturnUsing(fn($id) => Session::constructFrom($this->stripeSession(Order::where('stripe_session_id', $id)->firstOrFail())));
        $this->app->instance(StripeGateway::class, $gateway);
    }

    public function test_guest_non_student_and_unconfigured_checkout_cannot_create_orders(): void
    {
        $this->postJson(self::URL)->assertUnauthorized();
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->postJson(self::URL)->assertForbidden();
        Sanctum::actingAs($this->cartUser());
        config(['services.stripe.secret' => 'sk_live_not_allowed']);
        $this->postJson(self::URL)->assertServiceUnavailable();
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_cart_price_validation_pending_snapshot_and_resume(): void
    {
        $user = $this->cartUser();
        Sanctum::actingAs($user);
        $this->mockCheckout();
        $this->postJson(self::URL, ['total' => '0.01'])->assertUnprocessable();
        $this->postJson(self::URL)->assertOk()->assertJsonPath('data.total', '10.25');
        $order = $user->orders()->firstOrFail();
        $this->assertSame('pending', $order->status->value);
        $this->assertSame('10.25', $order->items()->firstOrFail()->price);
        $this->postJson(self::URL)->assertOk()->assertJsonPath('data.order_id', $order->id);
        $this->assertDatabaseCount('orders', 1);
        Course::findOrFail($order->items()->first()->course_id)->update(['price' => '20.00']);
        $this->postJson(self::URL)->assertConflict();
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('order_items', 1);
        $this->assertDatabaseCount('enrollments', 0);
        $this->getJson(self::URL . '/orders/' . $order->id)->assertOk()->assertJsonPath('data.status', 'pending')->assertJsonCount(0, 'data.learning_courses');
        Sanctum::actingAs(User::factory()->student()->create());
        $this->getJson(self::URL . '/orders/' . $order->id)->assertNotFound();
    }

    public function test_signed_paid_webhook_activates_once_and_clears_only_purchased_cart_rows(): void
    {
        $user = $this->cartUser();
        Sanctum::actingAs($user);
        $this->mockCheckout();
        $this->postJson(self::URL)->assertOk();
        $order = $user->orders()->firstOrFail();
        $courseId = $order->items()->first()->course_id;
        $extra = Course::factory()->published()->create();
        SavedCourse::factory()->for($user)->for($extra)->create(['type' => 'cart']);
        SavedCourse::factory()->for($user)->create(['course_id' => $courseId, 'type' => 'wishlist']);
        $this->signed($order, secret: 'wrong')->assertStatus(400);
        $this->signed($order, ['amount_total' => 1])->assertStatus(400);
        $this->signed($order, ['payment_status' => 'unpaid'])->assertOk();
        $this->assertDatabaseCount('enrollments', 0);
        $this->getJson('/api/student/courses/'.$courseId.'/progress')->assertForbidden();
        $this->signed($order)->assertOk();
        $this->signed($order)->assertOk();
        $this->getJson('/api/student/courses/'.$courseId.'/progress')->assertOk();
        $this->getJson(self::URL.'/orders/'.$order->id)->assertOk()
            ->assertJsonPath('data.learning_courses.0.id', $courseId);
        $this->getJson('/api/marketplace/courses/'.$courseId.'/enrollment')->assertOk()
            ->assertJsonPath('data.can_learn', true);
        $this->assertDatabaseCount('enrollments', 1);
        $this->assertDatabaseHas('enrollments', ['user_id' => $user->id, 'course_id' => $courseId, 'order_item_id' => $order->items()->first()->id, 'status' => 'active']);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'paid', 'stripe_payment_intent_id' => 'pi_test_' . $order->id]);
        $this->assertDatabaseMissing('saved_courses', ['user_id' => $user->id, 'course_id' => $courseId, 'type' => 'cart']);
        $this->assertDatabaseHas('saved_courses', ['user_id' => $user->id, 'course_id' => $extra->id, 'type' => 'cart']);
        $this->assertDatabaseHas('saved_courses', ['user_id' => $user->id, 'course_id' => $courseId, 'type' => 'wishlist']);
        $this->signed($order, ['status' => 'expired', 'payment_status' => 'unpaid'], 'checkout.session.expired')->assertOk();
        $this->getJson(self::URL . '/orders/' . $order->id)->assertOk()->assertJsonPath('data.status', 'paid');
    }

    public function test_expired_session_does_not_grant_access(): void
    {
        $user = $this->cartUser();
        Sanctum::actingAs($user);
        $this->mockCheckout();
        $this->postJson(self::URL)->assertOk();
        $order = $user->orders()->firstOrFail();
        $this->signed($order, ['status' => 'expired', 'payment_status' => 'unpaid', 'payment_intent' => null], 'checkout.session.expired')->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'cancelled']);
        $this->getJson(self::URL.'/orders/'.$order->id)->assertOk()->assertJsonCount(0, 'data.learning_courses');
        $this->assertDatabaseCount('enrollments', 0);
        $this->assertDatabaseCount('saved_courses', 1);
    }

    public function test_empty_and_enrolled_cart_cannot_checkout(): void
    {
        $user = User::factory()->student()->create();
        Sanctum::actingAs($user);
        $this->postJson(self::URL)->assertConflict();
        $course = Course::factory()->published()->create(['price' => 10]);
        SavedCourse::factory()->for($user)->for($course)->create(['type' => 'cart']);
        Enrollment::factory()->for($user)->for($course)->create(['status' => 'active']);
        $this->postJson(self::URL)->assertConflict();
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_invalid_metadata_mode_or_session_id_never_grants_enrollment(): void
    {
        $user = $this->cartUser();
        Sanctum::actingAs($user);
        $this->mockCheckout();
        $this->postJson(self::URL)->assertOk();
        $order = $user->orders()->firstOrFail();
        foreach (
            [
                ['id' => 'cs_test_wrong'],
                ['currency' => 'eur'],
                ['livemode' => true],
                ['client_reference_id' => '9999'],
                ['metadata' => ['integration' => 'careerpath', 'order_id' => (string) $order->id, 'user_id' => '9999']],
            ] as $override
        ) {
            $this->signed($order, $override)->assertStatus(400);
        }
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_signed_failed_payment_preserves_cart_and_never_unlocks_enrollment(): void
    {
        $user = $this->cartUser();
        Sanctum::actingAs($user);
        $this->mockCheckout();
        $this->postJson(self::URL)->assertOk();
        $order = $user->orders()->firstOrFail();
        $this->signed($order, ['payment_status' => 'unpaid', 'payment_intent' => null], 'checkout.session.async_payment_failed')->assertOk();
        $this->getJson(self::URL.'/orders/'.$order->id)->assertOk()->assertJsonPath('data.status', 'failed')->assertJsonCount(0, 'data.learning_courses');
        $this->assertDatabaseCount('enrollments', 0);
        $this->assertDatabaseCount('saved_courses', 1);
    }
}
