<?php

namespace App\Http\Controllers\Api\Marketplace;

use App\Http\Controllers\Controller;
use App\Services\Payment\StripeFulfillmentService;
use Illuminate\Http\Request;
use Stripe\Exception\SignatureVerificationException;
use Stripe\Webhook;
use UnexpectedValueException;

class StripeWebhookController extends Controller
{
    public function __invoke(Request $request, StripeFulfillmentService $fulfillment)
    {
        $secret = (string) config('services.stripe.webhook_secret');
        abort_unless(str_starts_with($secret, 'whsec_') && str_starts_with((string) config('services.stripe.secret'), 'sk_test_'), 503);

        try {
            $event = Webhook::constructEvent($request->getContent(), $request->header('Stripe-Signature', ''), $secret);
        } catch (UnexpectedValueException|SignatureVerificationException) {
            abort(400, 'Invalid webhook signature or body.');
        }

        $fulfillment->process($event);

        return response()->json(['received' => true]);
    }
}
