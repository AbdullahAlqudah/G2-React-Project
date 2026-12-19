<?php

namespace App\Services\Payment;

use App\Enums\OrderStatus;
use App\Models\Course;
use App\Models\Order;
use App\Models\User;
use App\Services\Marketplace\CartService;
use App\Services\Marketplace\CourseCatalogService;
use Illuminate\Support\Facades\DB;
use Stripe\Exception\ApiErrorException;

class CheckoutService
{
    public function __construct(private CartService $cart, private StripeGateway $stripe) {}

    public function start(User $user): array
    {
        $this->stripe->ensureConfigured();

        // Serialize checkout creation per student. Never expose an uncommitted order to Stripe.
        $order = DB::transaction(function () use ($user) {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            abort_if(
                $lockedUser->orders()
                    ->where('status', OrderStatus::RefundPending)
                    ->exists(),
                409,
                'A previous payment refund is being processed.'
            );
            $pending = $lockedUser->orders()->where('status', OrderStatus::Pending)->latest('id')->first();

            $cart = $this->cart->index($lockedUser);
            abort_unless($cart['ready_for_checkout'], 409, 'Review your cart before checkout.');
            $courseIds = $cart['items']->pluck('course_id');

            $courses = app(CourseCatalogService::class)
                ->publicCourses(Course::query())
                ->whereIn('id', $courseIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            abort_unless(
                $courses->count() === $courseIds->count(),
                409,
                'Some courses are no longer available.'
            );

            foreach ($cart['items'] as $item) {
                abort_unless(
                    $courses[$item['course_id']]->price === $item['course']->price,
                    409,
                    'Course prices have changed. Review your cart.'
                );
            }
            if ($pending) {
                $snapshot = $pending->items()->get()->mapWithKeys(fn ($item) => [$item->course_id => $item->price])->sortKeys()->all();
                $current = $cart['items']->mapWithKeys(fn ($item) => [$item['course_id'] => $item['course']->price])->sortKeys()->all();
                abort_unless($snapshot === $current, 409, 'Previous checkout has different courses or prices. Wait for confirmation or expiration.');
                foreach ($pending->items()->get() as $item) {
                    abort_unless(
                        $courses[$item->course_id]->moderation_version
                            === $item->moderation_version,
                        409,
                        'Previous checkout requires expiration or reconciliation.'
                    );
                }

                return $pending;
            }
            abort_if($cart['items']->count() > 100 || $this->cents($cart['total']) < 50 || $this->cents($cart['total']) > 99999999, 422, 'Cart is outside supported Stripe test payment limits.');
            abort_if($lockedUser->enrollments()->whereIn('course_id', $cart['items']->pluck('course_id'))->exists(), 409, 'An enrollment already exists. Contact the team.');

            $order = $lockedUser->orders()->create([
                'total' => $cart['total'], 'currency' => 'USD', 'status' => OrderStatus::Pending,
            ]);
            foreach ($cart['items'] as $item) {
                $order->items()->create([
                    'course_id' => $item['course_id'],
                    'price' => $item['course']->price,
                    'moderation_version' => $courses[$item['course_id']]->moderation_version,
                ]);
            }

            return $order;
        });

        try {
            if ($order->stripe_session_id) {
                abort_unless(str_starts_with($order->stripe_session_id, 'cs_test_'), 409, 'Pending order requires review.');
                $session = $this->stripe->retrieve($order->stripe_session_id);
            } else {
                // Stripe retains idempotency keys for at least 24h. Older unresolved
                // requests must be reconciled rather than risk a duplicate charge.
                abort_if($order->created_at->lt(now()->subHours(23)), 409, 'Pending checkout requires reconciliation.');
                $order->load(['items' => fn ($items) => $items->orderBy('id')]);
                $frontend = rtrim(config('services.stripe.frontend_url'), '/');
                $parameters = [
                    'mode' => 'payment',
                    'allowed_payment_method_types' => ['card'],
                    'client_reference_id' => (string) $order->id,
                    'metadata' => ['integration' => 'careerpath', 'order_id' => (string) $order->id, 'user_id' => (string) $order->user_id, 'order_ref' => $this->reference($order)],
                    'success_url' => $frontend.'/checkout/success?order_id='.$order->id,
                    'cancel_url' => $frontend.'/checkout/cancel?order_id='.$order->id,
                    'line_items' => $order->items->map(fn ($item) => [
                        'quantity' => 1,
                        'price_data' => [
                            'currency' => 'usd', 'unit_amount' => $this->cents($item->price),
                            'product_data' => ['name' => 'CareerPath Course #'.$item->course_id],
                        ],
                    ])->all(),
                ];
                // Immutable order items + order-specific key => safe retries.
                $key = 'careerpath-order-'.$this->reference($order);
                $session = $this->stripe->create($parameters, $key);
            }
        } catch (ApiErrorException $exception) {
            // Keep pending order for safe retry. Never expose provider diagnostics.
            logger()->warning('Stripe checkout request failed', ['order_id' => $order->id, 'error_type' => get_class($exception)]);
            abort(503, 'Unable to reach Stripe. Retry the same checkout.');
        }

        abort_unless($session->livemode === false && is_string($session->id) && str_starts_with($session->id, 'cs_test_')
            && (string) $session->client_reference_id === (string) $order->id
            && (string) $session->metadata?->order_id === (string) $order->id
            && (string) $session->metadata?->user_id === (string) $order->user_id
            && $session->metadata?->integration === 'careerpath'
            && hash_equals($this->reference($order), (string) $session->metadata?->order_ref)
            && $session->currency === 'usd' && $session->amount_total === $this->cents($order->total)
            && $session->mode === 'payment', 502, 'Unexpected Stripe session.');

        DB::transaction(function () use ($order, $session) {
            $current = Order::query()->lockForUpdate()->findOrFail($order->id);
            abort_if($current->stripe_session_id && $current->stripe_session_id !== $session->id, 409, 'Checkout session conflict.');
            if (! $current->stripe_session_id) {
                $current->update(['stripe_session_id' => $session->id]);
            }
        });

        abort_unless($session->status === 'open' && $session->payment_status === 'unpaid' && is_string($session->url)
            && parse_url($session->url, PHP_URL_SCHEME) === 'https'
            && parse_url($session->url, PHP_URL_HOST) === 'checkout.stripe.com', 409, 'Previous checkout is awaiting confirmation or expiration.');

        return ['order_id' => $order->id, 'checkout_url' => $session->url, 'total' => $order->total, 'currency' => $order->currency];
    }

    public function reference(Order $order): string
    {
        return hash_hmac('sha256', $order->id.'|'.$order->user_id.'|'.$order->created_at->getTimestamp(), config('app.key'));
    }

    public function cents(string $decimal): int
    {
        [$whole, $fraction] = explode('.', $decimal);

        return (int) $whole * 100 + (int) $fraction;
    }
}
