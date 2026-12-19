<?php

namespace App\Services\Payment;

use App\Enums\OrderStatus;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use Stripe\Exception\ApiErrorException;

class RefundService
{
    public function __construct(
        private StripeGateway $stripe,
        private CheckoutService $checkout
    ) {}

    public function process(Order $order): bool
    {
        $order->refresh();

        if ($order->status === OrderStatus::Refunded) {
            return true;
        }

        if ($order->status !== OrderStatus::RefundPending) {
            return false;
        }

        if (! $order->stripe_payment_intent_id) {
            return false;
        }

        // Do not automatically refund unresolved payment timing.
        if ($order->refund_reason !== 'Payment confirmed after course suspension.') {
            return false;
        }

        try {
            if ($order->stripe_refund_id) {
                $refund = $this->stripe->retrieveRefund(
                    $order->stripe_refund_id
                );
            } else {
                // Avoid unsafe retries after Stripe's idempotency window.
                if ($order->updated_at->lt(now()->subHours(23))) {
                    return false;
                }

                $refund = $this->stripe->refund(
                    $order->stripe_payment_intent_id,
                    'careerpath-refund-'.$this->checkout->reference($order)
                );
            }

            if (
                $refund->payment_intent !== $order->stripe_payment_intent_id
                || $refund->amount !== $this->checkout->cents($order->total)
                || $refund->currency !== strtolower($order->currency)
            ) {
                return false;
            }

            return DB::transaction(function () use ($order, $refund) {
                $locked = Order::query()
                    ->lockForUpdate()
                    ->findOrFail($order->id);

                if ($locked->status === OrderStatus::Refunded) {
                    return true;
                }

                if ($locked->status !== OrderStatus::RefundPending) {
                    return false;
                }

                if (
                    $locked->stripe_refund_id
                    && $locked->stripe_refund_id !== $refund->id
                ) {
                    return false;
                }

                $locked->stripe_refund_id = $refund->id;

                if ($refund->status === 'succeeded') {
                    $locked->status = OrderStatus::Refunded;
                    $locked->refunded_at = now();
                }

                $locked->save();

                return $locked->status === OrderStatus::Refunded;
            });

        } catch (ApiErrorException $exception) {
            logger()->warning('Stripe refund request failed', [
                'order_id' => $order->id,
                'error_type' => get_class($exception),
            ]);

            return false;
        }
    }
}
