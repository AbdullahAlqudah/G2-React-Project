<?php

namespace App\Services\Payment;

use Stripe\ApiRequestor;
use Stripe\Checkout\Session;
use Stripe\HttpClient\CurlClient;
use Stripe\PaymentIntent;
use Stripe\Refund;
use Stripe\StripeClient;

class StripeGateway
{
    public function ensureConfigured(): void
    {
        abort_unless(str_starts_with((string) config('services.stripe.secret'), 'sk_test_')
            && str_starts_with((string) config('services.stripe.webhook_secret'), 'whsec_'), 503, 'Stripe test checkout is not configured.');
    }

    private function client(): StripeClient
    {
        $this->ensureConfigured();
        $http = new CurlClient;
        $http->setConnectTimeout(5);
        $http->setTimeout(15);
        ApiRequestor::setHttpClient($http);

        return new StripeClient(config('services.stripe.secret'));
    }

    public function create(array $parameters, string $key): Session
    {
        return $this->client()->checkout->sessions->create($parameters, ['idempotency_key' => $key]);
    }

    public function retrieve(string $id): Session
    {
        return $this->client()->checkout->sessions->retrieve($id);

    }

    public function refund(
        string $paymentIntentId,
        string $key
    ): Refund {
        return $this->client()->refunds->create([
            'payment_intent' => $paymentIntentId,
        ], [
            'idempotency_key' => $key,
        ]);
    }

    public function retrieveRefund(string $id): Refund
    {
        return $this->client()->refunds->retrieve($id);
    }

    public function expire(string $id): Session
    {
        return $this->client()->checkout->sessions->expire($id);
    }

    public function retrievePaymentIntent(
        string $id
    ): PaymentIntent {
        return $this->client()->paymentIntents->retrieve(
            $id,
            ['expand' => ['latest_charge']]
        );
    }
}
