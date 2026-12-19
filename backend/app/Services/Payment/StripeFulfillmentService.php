<?php

namespace App\Services\Payment;

use App\Enums\CourseStatus;
use App\Enums\EnrollmentStatus;
use App\Enums\OrderStatus;
use App\Models\Course;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Stripe\Event;

class StripeFulfillmentService
{
    public function __construct(
        private CheckoutService $checkout
    ) {}

    public function process(Event $event): void
    {
        if (! in_array($event->type, [
            'checkout.session.completed',
            'checkout.session.async_payment_succeeded',
            'checkout.session.expired',
            'checkout.session.async_payment_failed',
        ], true)) {
            return;
        }

        $session = $event->data->object;

        if ($session->metadata?->integration !== 'careerpath') {
            return;
        }

        abort_unless(
            $event->livemode === false
            && $session->livemode === false
            && is_string($session->id)
            && str_starts_with($session->id, 'cs_test_')
            && $session->object === 'checkout.session'
            && $session->mode === 'payment',
            400
        );

        $orderId = (string) $session->metadata?->order_id;

        abort_unless(
            preg_match('/^[1-9][0-9]{0,17}$/', $orderId),
            400
        );

        DB::transaction(function () use ($session, $event, $orderId) {

            $candidate = Order::findOrFail($orderId);

            $user = User::query()
                ->lockForUpdate()
                ->findOrFail($candidate->user_id);

            $courseIds = $candidate->items()
                ->pluck('course_id');

            $courses = Course::query()
                ->whereIn('id', $courseIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $order = Order::query()
                ->lockForUpdate()
                ->findOrFail($orderId);

            // Validate the payment reference.
            abort_unless(
                (string) $user->id === (string) $session->metadata?->user_id
                && (string) $order->id === (string) $session->client_reference_id
                && hash_equals(
                    $this->checkout->reference($order),
                    (string) $session->metadata?->order_ref
                )
                && $session->currency === strtolower($order->currency)
                && $session->amount_total === $this->checkout->cents($order->total)
                && (
                    ! $order->stripe_session_id
                    || $order->stripe_session_id === $session->id
                ),
                400,
                'Invalid payment reference.'
            );

            // Prevent duplicate fulfillment.
            if (in_array($order->status, [
                OrderStatus::Paid,
                OrderStatus::Refunded,
                OrderStatus::RefundPending,
            ], true)) {
                return;
            }

            // Handle expired or failed payments.
            if (in_array($event->type, [
                'checkout.session.expired',
                'checkout.session.async_payment_failed',
            ], true)) {

                if (
                    $order->status === OrderStatus::Pending
                    && $session->payment_status === 'unpaid'
                ) {
                    $order->update([
                        'stripe_session_id' => $session->id,
                        'status' => $event->type === 'checkout.session.expired'
                            ? OrderStatus::Cancelled
                            : OrderStatus::Failed,
                    ]);
                }

                return;
            }

            // Wait for confirmed payment.
            if (
                $session->payment_status !== 'paid'
                || $session->status !== 'complete'
            ) {
                return;
            }

            abort_unless(
                $order->status === OrderStatus::Pending
                && is_string($session->payment_intent)
                && str_starts_with($session->payment_intent, 'pi_'),
                409,
                'Order requires reconciliation.'
            );

            $items = $order->items()
                ->lockForUpdate()
                ->get();

            // Validate the original order total.
            abort_unless(
                $items->isNotEmpty()
                && $items->sum(
                    fn ($item) => $this->checkout->cents($item->price)
                ) === $session->amount_total,
                409
            );

            // Detect courses affected by suspension.
            $requiresReview = $items->contains(
                function ($item) use ($courses) {

                    $course = $courses->get($item->course_id);

                    return ! $course
                        || $item->invalidated_at !== null
                        || $course->moderation_version !== $item->moderation_version
                        || $course->status !== CourseStatus::Published;
                }
            );

            // Preserve payment details without granting access.
            if ($requiresReview) {
                $order->update([
                    'status' => OrderStatus::RefundPending,
                    'stripe_session_id' => $session->id,
                    'stripe_payment_intent_id' => $session->payment_intent,
                    'refund_reason' => 'Course became unavailable during checkout; payment requires reconciliation.',
                ]);

                return;
            }

            // Create student enrollments.
            foreach ($items as $item) {

                $existing = $user->enrollments()
                    ->where('course_id', $item->course_id)
                    ->first();

                abort_if(
                    $existing
                    && $existing->order_item_id !== $item->id,
                    409,
                    'Enrollment conflict requires reconciliation.'
                );

                if (! $existing) {
                    $user->enrollments()->create([
                        'course_id' => $item->course_id,
                        'order_item_id' => $item->id,
                        'status' => EnrollmentStatus::Active,
                    ]);
                }
            }

            // Confirm successful payment.
            $order->update([
                'status' => OrderStatus::Paid,
                'stripe_session_id' => $session->id,
                'stripe_payment_intent_id' => $session->payment_intent,
                'paid_at' => now(),
            ]);

            // Remove only purchased courses from the cart.
            $user->savedCourses()
                ->cart()
                ->whereIn('course_id', $items->pluck('course_id'))
                ->delete();

        }, 3);
    }
}
